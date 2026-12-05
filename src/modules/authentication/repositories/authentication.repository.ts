import { HttpStatus } from '@nestjs/common';
import { ApiError } from '../../../common/errors/api-error';
import { isUniqueViolation } from '../../../common/errors/database-error';
import { Injectable } from '@nestjs/common';
import { and, eq, gt, isNull, type InferInsertModel } from 'drizzle-orm';
import { DatabaseService } from '../../../database/database.service';
import { authenticationIdentities, authenticationSessions, userAccounts, type User } from '../../../database/schema';
import type { HeightUnit, WeightUnit } from '../../../common/health-measurements/measurements';

type NewSession = InferInsertModel<typeof authenticationSessions> & {
  id: string;
  userId: string;
  familyId: string;
};

export type RotationResult =
  | { kind: 'rotated'; userId: string; sessionId: string }
  | { kind: 'invalid' | 'expired' | 'reused' | 'disabled' };

@Injectable()
export class AuthenticationRepository {
  constructor(private readonly database: DatabaseService) {}

  async isAccessSessionActive(userId: string, sessionId: string): Promise<boolean> {
    const [session] = await this.database.db
      .select({ id: authenticationSessions.id })
      .from(authenticationSessions)
      .innerJoin(userAccounts, eq(userAccounts.id, authenticationSessions.userId))
      .where(
        and(
          eq(userAccounts.id, userId),
          eq(userAccounts.status, 'active'),
          eq(authenticationSessions.id, sessionId),
          isNull(authenticationSessions.revokedAt),
          gt(authenticationSessions.expiresAt, new Date()),
        ),
      )
      .limit(1);
    return Boolean(session);
  }

  async restoreDeletedAccount(id: string): Promise<User | undefined> {
    const [user] = await this.database.db
      .update(userAccounts)
      .set({
        status: 'active',
        deletionRequestedAt: null,
        recoverableUntil: null,
        updatedAt: new Date(),
      })
      .where(
        and(eq(userAccounts.id, id), eq(userAccounts.status, 'disabled'), gt(userAccounts.recoverableUntil, new Date())),
      )
      .returning();
    return user;
  }

  async findUserByEmail(email: string): Promise<User | undefined> {
    const [user] = await this.database.db
      .select()
      .from(userAccounts)
      .where(eq(userAccounts.email, email))
      .limit(1);
    return user;
  }

  async findUserByReferralCode(code: string): Promise<User | undefined> {
    const [user] = await this.database.db
      .select()
      .from(userAccounts)
      .where(eq(userAccounts.referralCode, code))
      .limit(1);
    return user;
  }

  private async retryGeneratedIdentifierCollision<T>(action: () => Promise<T>): Promise<T> {
    for (let attempt = 0; ; attempt++) {
      try {
        return await action();
      } catch (error) {
        const collision = isUniqueViolation(error, 'user_accounts_referral_code_unique')
          || isUniqueViolation(error, 'user_accounts_username_unique');
        if (attempt >= 4 || !collision) throw error;
      }
    }
  }

  async findUserById(id: string): Promise<User | undefined> {
    const [user] = await this.database.db.select().from(userAccounts).where(eq(userAccounts.id, id)).limit(1);
    return user;
  }

  async createPasswordUser(input: {
    email: string;
    passwordHash: string;
    referredByUserId?: string;
    fullName?: string;
    heightValue?: number;
    heightUnit?: HeightUnit;
    weightValue?: number;
    weightUnit?: WeightUnit;
    heightCm?: number;
    weightKg?: number;
  }): Promise<User> {
    const [user] = await this.retryGeneratedIdentifierCollision(() =>
      this.database.db
        .insert(userAccounts)
        .values({
          referredByUserId: input.referredByUserId,
          referredAt: input.referredByUserId ? new Date() : undefined,
          email: input.email,
          passwordHash: input.passwordHash,
          fullName: input.fullName,
          heightValue: input.heightValue,
          heightUnit: input.heightUnit,
          weightValue: input.weightValue,
          weightUnit: input.weightUnit,
          heightCm: input.heightCm,
          weightKg: input.weightKg,
        })
        .returning(),
    );
    if (!user) throw new Error('User insert returned no row');
    return user;
  }

  async findGoogleUser(subject: string): Promise<User | undefined> {
    const [result] = await this.database.db
      .select({ user: userAccounts })
      .from(authenticationIdentities)
      .innerJoin(userAccounts, eq(authenticationIdentities.userId, userAccounts.id))
      .where(
        and(eq(authenticationIdentities.provider, 'google'), eq(authenticationIdentities.providerSubject, subject)),
      )
      .limit(1);
    return result?.user;
  }

  async createGoogleUser(input: {
    subject: string;
    referredByUserId?: string;
    email: string | null;
    fullName: string | null;
    emailVerified: boolean;
  }): Promise<User> {
    try {
      return await this.retryGeneratedIdentifierCollision(() =>
        this.database.db.transaction(async (tx) => {
          const [user] = await tx
            .insert(userAccounts)
            .values({
              referredByUserId: input.referredByUserId,
              referredAt: input.referredByUserId ? new Date() : undefined,
              email: input.email,
              fullName: input.fullName,
              emailVerifiedAt: input.emailVerified && input.email ? new Date() : null,
            })
            .returning();
          if (!user) throw new Error('Google user insert returned no row');
          await tx.insert(authenticationIdentities).values({
            userId: user.id,
            provider: 'google',
            providerSubject: input.subject,
            providerEmail: input.email,
          });
          return user;
        }),
      );
    } catch (error) {
      const existing = await this.findGoogleUser(input.subject);
      if (existing) return existing;
      throw error;
    }
  }

  async createSession(session: NewSession): Promise<void> {
    await this.database.db.transaction(async (tx) => {
      const [user] = await tx
        .select()
        .from(userAccounts)
        .where(eq(userAccounts.id, session.userId))
        .limit(1)
        .for('update');
      if (!user || user.status !== 'active')
        throw new ApiError(
          'ACCOUNT_UNAVAILABLE',
          'This account is unavailable',
          HttpStatus.FORBIDDEN,
        );
      await tx.insert(authenticationSessions).values(session);
    });
  }

  async rotateSession(input: {
    currentTokenHash: string;
    replacement: NewSession;
    now: Date;
  }): Promise<RotationResult> {
    return this.database.db.transaction(async (tx) => {
      // Account-first locking matches soft deletion, avoiding deadlocks and escaped sessions.
      const [candidate] = await tx
        .select()
        .from(authenticationSessions)
        .where(eq(authenticationSessions.tokenHash, input.currentTokenHash))
        .limit(1);
      if (!candidate) return { kind: 'invalid' };
      const [user] = await tx
        .select()
        .from(userAccounts)
        .where(eq(userAccounts.id, candidate.userId))
        .limit(1)
        .for('update');
      const [current] = await tx
        .select()
        .from(authenticationSessions)
        .where(eq(authenticationSessions.tokenHash, input.currentTokenHash))
        .limit(1)
        .for('update');

      if (!current) return { kind: 'invalid' };

      if (current.revokedAt) {
        await tx
          .update(authenticationSessions)
          .set({ revokedAt: input.now })
          .where(and(eq(authenticationSessions.familyId, current.familyId), isNull(authenticationSessions.revokedAt)));
        return { kind: 'reused' };
      }

      if (current.expiresAt <= input.now) {
        await tx
          .update(authenticationSessions)
          .set({ revokedAt: input.now, lastUsedAt: input.now })
          .where(eq(authenticationSessions.id, current.id));
        return { kind: 'expired' };
      }

      if (!user || user.status !== 'active') {
        await tx
          .update(authenticationSessions)
          .set({ revokedAt: input.now })
          .where(and(eq(authenticationSessions.familyId, current.familyId), isNull(authenticationSessions.revokedAt)));
        return { kind: 'disabled' };
      }

      await tx.insert(authenticationSessions).values({
        ...input.replacement,
        userId: current.userId,
        familyId: current.familyId,
      });
      await tx
        .update(authenticationSessions)
        .set({
          revokedAt: input.now,
          lastUsedAt: input.now,
          replacedBySessionId: input.replacement.id,
        })
        .where(eq(authenticationSessions.id, current.id));
      return { kind: 'rotated', userId: current.userId, sessionId: input.replacement.id };
    });
  }

  async revokeSession(tokenHash: string, now: Date): Promise<void> {
    await this.database.db
      .update(authenticationSessions)
      .set({ revokedAt: now, lastUsedAt: now })
      .where(and(eq(authenticationSessions.tokenHash, tokenHash), isNull(authenticationSessions.revokedAt)));
  }
}
