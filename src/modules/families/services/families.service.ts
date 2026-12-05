import { HttpStatus, Injectable } from '@nestjs/common';
import { and, desc, eq, gte, inArray, ne } from 'drizzle-orm';
import { ApiError } from '../../../common/errors/api-error';
import { DatabaseService } from '../../../database/database.service';
import {
  families,
  familyMembers,
  familySosEvents,
  medicineDoseLogs,
  personalWellnessSettings,
  userAccounts,
  userPushTokens,
  waterIntakeLogs,
} from '../../../database/schema';
import { addDays, APP_TIMEZONE, localDay } from '../../personal-wellness/domain/personal-wellness.domain';
import type {
  CreateFamilyDto,
  InviteFamilyMemberDto,
  JoinFamilyDto,
  NudgeMemberDto,
  RegisterPushTokenDto,
  TriggerSosDto,
  UpdateSharingDto,
} from '../requests/families.dto';

@Injectable()
export class FamiliesService {
  constructor(private readonly database: DatabaseService) {}

  private async getAcceptedMembership(userId: string) {
    const [row] = await this.database.db
      .select()
      .from(familyMembers)
      .where(and(eq(familyMembers.userId, userId), eq(familyMembers.status, 'accepted')))
      .limit(1);
    return row;
  }

  async getMyFamily(userId: string) {
    const membership = await this.getAcceptedMembership(userId);
    const pendingRows = await this.database.db
      .select({
        memberId: familyMembers.id,
        familyId: families.id,
        familyName: families.name,
        relationLabel: familyMembers.relationLabel,
        invitedByName: userAccounts.fullName,
        invitedByUsername: userAccounts.username,
        createdAt: familyMembers.createdAt,
      })
      .from(familyMembers)
      .innerJoin(families, eq(families.id, familyMembers.familyId))
      .innerJoin(userAccounts, eq(userAccounts.id, familyMembers.invitedByUserId))
      .where(and(eq(familyMembers.userId, userId), eq(familyMembers.status, 'pending')));

    if (!membership) {
      return { family: null, members: [], pendingInvites: pendingRows };
    }

    const [family] = await this.database.db
      .select()
      .from(families)
      .where(eq(families.id, membership.familyId))
      .limit(1);

    const members = await this.database.db
      .select({
        memberId: familyMembers.id,
        userId: userAccounts.id,
        fullName: userAccounts.fullName,
        username: userAccounts.username,
        role: familyMembers.role,
        status: familyMembers.status,
        relationLabel: familyMembers.relationLabel,
        shareMedicines: familyMembers.shareMedicines,
        shareActivity: familyMembers.shareActivity,
        joinedAt: familyMembers.joinedAt,
      })
      .from(familyMembers)
      .innerJoin(userAccounts, eq(userAccounts.id, familyMembers.userId))
      .where(eq(familyMembers.familyId, membership.familyId));

    return {
      family: family
        ? {
            id: family.id,
            name: family.name,
            inviteCode: family.inviteCode,
            myRole: membership.role,
            myShareMedicines: membership.shareMedicines,
            myShareActivity: membership.shareActivity,
          }
        : null,
      members,
      pendingInvites: pendingRows,
    };
  }

  async createFamily(userId: string, input: CreateFamilyDto) {
    const existing = await this.getAcceptedMembership(userId);
    if (existing) {
      throw new ApiError('ALREADY_IN_FAMILY', 'You already belong to a family', HttpStatus.CONFLICT);
    }

    await this.database.db.transaction(async (tx) => {
      const [created] = await tx
        .insert(families)
        .values({ name: input.name, createdByUserId: userId })
        .returning();

      await tx.insert(familyMembers).values({
        familyId: created!.id,
        userId,
        role: 'admin',
        status: 'accepted',
        relationLabel: input.relationLabel ?? null,
        invitedByUserId: userId,
        joinedAt: new Date(),
      });
    });

    return this.getMyFamily(userId);
  }

  async inviteByUsername(userId: string, input: InviteFamilyMemberDto) {
    const membership = await this.getAcceptedMembership(userId);
    if (!membership || membership.role !== 'admin') {
      throw new ApiError(
        'FAMILY_ADMIN_REQUIRED',
        'Only a family admin can invite members',
        HttpStatus.FORBIDDEN,
      );
    }

    const [target] = await this.database.db
      .select()
      .from(userAccounts)
      .where(and(eq(userAccounts.username, input.username), eq(userAccounts.status, 'active')))
      .limit(1);

    if (!target) {
      throw new ApiError(
        'USER_NOT_FOUND',
        'No active user found with that username',
        HttpStatus.NOT_FOUND,
      );
    }
    if (target.id === userId) {
      throw new ApiError('CANNOT_INVITE_SELF', 'You are already in this family', HttpStatus.BAD_REQUEST);
    }

    const [existingInFamily] = await this.database.db
      .select()
      .from(familyMembers)
      .where(and(eq(familyMembers.familyId, membership.familyId), eq(familyMembers.userId, target.id)))
      .limit(1);

    if (existingInFamily) {
      throw new ApiError(
        'ALREADY_INVITED',
        'This user is already a member or has a pending invite',
        HttpStatus.CONFLICT,
      );
    }

    await this.database.db.insert(familyMembers).values({
      familyId: membership.familyId,
      userId: target.id,
      role: 'member',
      status: 'pending',
      relationLabel: input.relationLabel ?? null,
      invitedByUserId: userId,
    });

    return this.getMyFamily(userId);
  }

  async joinByCode(userId: string, input: JoinFamilyDto) {
    const existing = await this.getAcceptedMembership(userId);
    if (existing) {
      throw new ApiError('ALREADY_IN_FAMILY', 'Leave your current family first', HttpStatus.CONFLICT);
    }

    const [family] = await this.database.db
      .select()
      .from(families)
      .where(eq(families.inviteCode, input.inviteCode))
      .limit(1);

    if (!family) {
      throw new ApiError('FAMILY_NOT_FOUND', 'Invalid family invite code', HttpStatus.NOT_FOUND);
    }

    await this.database.db
      .insert(familyMembers)
      .values({
        familyId: family.id,
        userId,
        role: 'member',
        status: 'accepted',
        relationLabel: input.relationLabel ?? null,
        invitedByUserId: family.createdByUserId,
        joinedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: [familyMembers.familyId, familyMembers.userId],
        set: {
          status: 'accepted',
          relationLabel: input.relationLabel ?? null,
          joinedAt: new Date(),
          updatedAt: new Date(),
        },
      });

    return this.getMyFamily(userId);
  }

  async respondToInvite(userId: string, memberId: string, action: 'accept' | 'decline') {
    const [invite] = await this.database.db
      .select()
      .from(familyMembers)
      .where(
        and(
          eq(familyMembers.id, memberId),
          eq(familyMembers.userId, userId),
          eq(familyMembers.status, 'pending'),
        ),
      )
      .limit(1);

    if (!invite) {
      throw new ApiError('INVITE_NOT_FOUND', 'Family invite not found', HttpStatus.NOT_FOUND);
    }

    if (action === 'decline') {
      await this.database.db.delete(familyMembers).where(eq(familyMembers.id, memberId));
      return this.getMyFamily(userId);
    }

    const existing = await this.getAcceptedMembership(userId);
    if (existing) {
      throw new ApiError('ALREADY_IN_FAMILY', 'Leave your current family first', HttpStatus.CONFLICT);
    }

    await this.database.db
      .update(familyMembers)
      .set({ status: 'accepted', joinedAt: new Date(), updatedAt: new Date() })
      .where(eq(familyMembers.id, memberId));

    return this.getMyFamily(userId);
  }

  async updateSharing(userId: string, input: UpdateSharingDto) {
    const membership = await this.getAcceptedMembership(userId);
    if (!membership) {
      throw new ApiError('NOT_IN_FAMILY', 'You are not in a family yet', HttpStatus.NOT_FOUND);
    }

    await this.database.db
      .update(familyMembers)
      .set({
        ...(input.shareMedicines !== undefined ? { shareMedicines: input.shareMedicines } : {}),
        ...(input.shareActivity !== undefined ? { shareActivity: input.shareActivity } : {}),
        updatedAt: new Date(),
      })
      .where(eq(familyMembers.id, membership.id));

    return this.getMyFamily(userId);
  }

  async removeMember(userId: string, memberId: string) {
    const membership = await this.getAcceptedMembership(userId);
    if (!membership) {
      throw new ApiError('NOT_IN_FAMILY', 'You are not in a family yet', HttpStatus.NOT_FOUND);
    }

    const [target] = await this.database.db
      .select()
      .from(familyMembers)
      .where(and(eq(familyMembers.id, memberId), eq(familyMembers.familyId, membership.familyId)))
      .limit(1);

    if (!target) {
      throw new ApiError('MEMBER_NOT_FOUND', 'Family member not found', HttpStatus.NOT_FOUND);
    }

    const isSelf = target.userId === userId;
    if (!isSelf && membership.role !== 'admin') {
      throw new ApiError(
        'FAMILY_ADMIN_REQUIRED',
        'Only a family admin can remove other members',
        HttpStatus.FORBIDDEN,
      );
    }

    await this.database.db.delete(familyMembers).where(eq(familyMembers.id, memberId));
    return this.getMyFamily(userId);
  }

  async getFamilyOverview(userId: string) {
    const membership = await this.getAcceptedMembership(userId);
    if (!membership) {
      return { today: localDay(new Date(), APP_TIMEZONE), members: [] };
    }

    const today = localDay(new Date(), APP_TIMEZONE);
    const accepted = await this.database.db
      .select({
        memberId: familyMembers.id,
        userId: userAccounts.id,
        fullName: userAccounts.fullName,
        username: userAccounts.username,
        role: familyMembers.role,
        relationLabel: familyMembers.relationLabel,
        shareMedicines: familyMembers.shareMedicines,
        shareActivity: familyMembers.shareActivity,
      })
      .from(familyMembers)
      .innerJoin(userAccounts, eq(userAccounts.id, familyMembers.userId))
      .where(and(eq(familyMembers.familyId, membership.familyId), eq(familyMembers.status, 'accepted')));

    const userIds = accepted.map((m) => m.userId);
    if (!userIds.length) return { today, members: [] };

    const settingsRows = await this.database.db
      .select()
      .from(personalWellnessSettings)
      .where(inArray(personalWellnessSettings.userId, userIds));
    const doseRows = await this.database.db
      .select()
      .from(medicineDoseLogs)
      .where(and(inArray(medicineDoseLogs.userId, userIds), eq(medicineDoseLogs.day, today)));
    const waterRows = await this.database.db
      .select()
      .from(waterIntakeLogs)
      .where(and(inArray(waterIntakeLogs.userId, userIds), eq(waterIntakeLogs.day, today)));

    const settingsMap = new Map(settingsRows.map((s) => [s.userId, s]));

    const members = accepted.map((member) => {
      const settings = settingsMap.get(member.userId);
      const isSelf = member.userId === userId;

      let medicinesSummary: {
        shared: boolean;
        totalDoses: number;
        takenDoses: number;
        doses: { medicineId: string; name: string; time: string; amount: string; status: string }[];
      } = { shared: false, totalDoses: 0, takenDoses: 0, doses: [] };

      if (isSelf || member.shareMedicines) {
        const userDoseLogs = doseRows.filter((d) => d.userId === member.userId);
        const logMap = new Map(userDoseLogs.map((d) => [`${d.medicineId}:${d.time}`, d.status]));
        const doses: { medicineId: string; name: string; time: string; amount: string; status: string }[] = [];
        for (const med of settings?.medicines ?? []) {
          if (!med.enabled) continue;
          for (const d of med.doses ?? []) {
            doses.push({
              medicineId: med.id,
              name: med.name,
              time: d.time,
              amount: d.amount,
              status: logMap.get(`${med.id}:${d.time}`) ?? 'pending',
            });
          }
        }
        doses.sort((a, b) => a.time.localeCompare(b.time));
        medicinesSummary = {
          shared: true,
          totalDoses: doses.length,
          takenDoses: doses.filter((d) => d.status === 'taken').length,
          doses,
        };
      }

      let activitySummary: {
        shared: boolean;
        steps: number | null;
        stepGoal: number | null;
        activeMinutes: number | null;
        waterMl: number;
        waterGoalMl: number | null;
      } = {
        shared: false,
        steps: null,
        stepGoal: null,
        activeMinutes: null,
        waterMl: 0,
        waterGoalMl: null,
      };

      if (isSelf || member.shareActivity) {
        const dayActivity = settings?.activityTracking?.days?.find((d) => d.day === today);
        const waterMl = waterRows
          .filter((w) => w.userId === member.userId)
          .reduce((sum, w) => sum + w.amountMl, 0);
        activitySummary = {
          shared: true,
          steps: dayActivity?.values?.Steps ?? null,
          stepGoal: settings?.activityTracking?.goals?.Steps ?? null,
          activeMinutes: dayActivity?.values?.ExerciseSession ?? null,
          waterMl,
          waterGoalMl: settings?.waterPlan?.targetMl ?? null,
        };
      }

      return {
        memberId: member.memberId,
        userId: member.userId,
        fullName: member.fullName,
        username: member.username,
        role: member.role,
        relationLabel: member.relationLabel,
        isSelf,
        medicines: medicinesSummary,
        activity: activitySummary,
      };
    });

    return { today, members };
  }

  async getWeeklyDigest(userId: string) {
    const membership = await this.getAcceptedMembership(userId);
    const today = localDay(new Date(), APP_TIMEZONE);
    const weekStart = addDays(today, -6);
    if (!membership) {
      return { weekStart, weekEnd: today, members: [] };
    }

    const accepted = await this.database.db
      .select({
        memberId: familyMembers.id,
        userId: userAccounts.id,
        fullName: userAccounts.fullName,
        username: userAccounts.username,
        relationLabel: familyMembers.relationLabel,
        shareMedicines: familyMembers.shareMedicines,
        shareActivity: familyMembers.shareActivity,
      })
      .from(familyMembers)
      .innerJoin(userAccounts, eq(userAccounts.id, familyMembers.userId))
      .where(and(eq(familyMembers.familyId, membership.familyId), eq(familyMembers.status, 'accepted')));

    const userIds = accepted.map((m) => m.userId);
    if (!userIds.length) return { weekStart, weekEnd: today, members: [] };

    const settingsRows = await this.database.db
      .select()
      .from(personalWellnessSettings)
      .where(inArray(personalWellnessSettings.userId, userIds));
    const doseRows = await this.database.db
      .select()
      .from(medicineDoseLogs)
      .where(and(inArray(medicineDoseLogs.userId, userIds), gte(medicineDoseLogs.day, weekStart)));
    const waterRows = await this.database.db
      .select()
      .from(waterIntakeLogs)
      .where(and(inArray(waterIntakeLogs.userId, userIds), gte(waterIntakeLogs.day, weekStart)));

    const settingsMap = new Map(settingsRows.map((s) => [s.userId, s]));

    const members = accepted.map((member) => {
      const settings = settingsMap.get(member.userId);
      const isSelf = member.userId === userId;

      let medicineDigest: {
        shared: boolean;
        takenDoses: number;
        scheduledDoses: number;
        adherencePercent: number | null;
        lowStockMedicines: { id: string; name: string; stock: number }[];
      } = { shared: false, takenDoses: 0, scheduledDoses: 0, adherencePercent: null, lowStockMedicines: [] };

      if (isSelf || member.shareMedicines) {
        const enabledMeds = (settings?.medicines ?? []).filter((m) => m.enabled);
        const dailyDoseCount = enabledMeds.reduce((sum, m) => sum + (m.doses?.length ?? 0), 0);
        const scheduledDoses = dailyDoseCount * 7;
        const takenDoses = doseRows.filter(
          (d) => d.userId === member.userId && d.status === 'taken',
        ).length;
        const lowStockMedicines = enabledMeds
          .filter(
            (m) =>
              typeof m.stock === 'number' && m.stock <= (typeof m.lowStockThreshold === 'number' ? m.lowStockThreshold : 5),
          )
          .map((m) => ({ id: m.id, name: m.name, stock: m.stock! }));

        medicineDigest = {
          shared: true,
          takenDoses,
          scheduledDoses,
          adherencePercent: scheduledDoses > 0 ? Math.min(100, Math.round((takenDoses / scheduledDoses) * 100)) : null,
          lowStockMedicines,
        };
      }

      let activityDigest: {
        shared: boolean;
        avgDailySteps: number | null;
        activeDays: number;
        waterGoalDays: number;
      } = { shared: false, avgDailySteps: null, activeDays: 0, waterGoalDays: 0 };

      if (isSelf || member.shareActivity) {
        const days = (settings?.activityTracking?.days ?? []).filter((d) => d.day >= weekStart);
        const stepDays = days.filter((d) => typeof d.values?.Steps === 'number' && d.values.Steps > 0);
        const totalSteps = stepDays.reduce((sum, d) => sum + (d.values?.Steps ?? 0), 0);
        const waterTarget = settings?.waterPlan?.targetMl ?? 2000;
        const waterByDay = new Map<string, number>();
        for (const w of waterRows) {
          if (w.userId === member.userId) {
            waterByDay.set(w.day, (waterByDay.get(w.day) ?? 0) + w.amountMl);
          }
        }
        const waterGoalDays = Array.from(waterByDay.values()).filter((ml) => ml >= waterTarget).length;

        activityDigest = {
          shared: true,
          avgDailySteps: stepDays.length ? Math.round(totalSteps / stepDays.length) : 0,
          activeDays: stepDays.length,
          waterGoalDays,
        };
      }

      return {
        memberId: member.memberId,
        userId: member.userId,
        fullName: member.fullName,
        username: member.username,
        relationLabel: member.relationLabel,
        isSelf,
        medicines: medicineDigest,
        activity: activityDigest,
      };
    });

    return { weekStart, weekEnd: today, members };
  }

  async registerPushToken(userId: string, input: RegisterPushTokenDto) {
    await this.database.db
      .insert(userPushTokens)
      .values({
        userId,
        expoPushToken: input.token,
        platform: input.platform ?? 'android',
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: userPushTokens.userId,
        set: {
          expoPushToken: input.token,
          platform: input.platform ?? 'android',
          updatedAt: new Date(),
        },
      });
    return { saved: true };
  }

  async triggerSos(userId: string, input: TriggerSosDto) {
    const membership = await this.getAcceptedMembership(userId);
    if (!membership) {
      throw new ApiError('NOT_IN_FAMILY', 'Join or create a family first to alert family members', HttpStatus.NOT_FOUND);
    }

    const [sender] = await this.database.db
      .select()
      .from(userAccounts)
      .where(eq(userAccounts.id, userId))
      .limit(1);
    const bloodGroup =
      typeof sender?.profileSetup?.bloodGroup === 'string' && sender.profileSetup.bloodGroup
        ? sender.profileSetup.bloodGroup
        : null;

    const [created] = await this.database.db
      .insert(familySosEvents)
      .values({
        familyId: membership.familyId,
        triggeredByUserId: userId,
        latitude: input.latitude ?? null,
        longitude: input.longitude ?? null,
        bloodGroup,
        message: input.message ?? null,
      })
      .returning();

    const otherMembers = await this.database.db
      .select({ userId: familyMembers.userId })
      .from(familyMembers)
      .where(
        and(
          eq(familyMembers.familyId, membership.familyId),
          eq(familyMembers.status, 'accepted'),
          ne(familyMembers.userId, userId),
        ),
      );

    let notifiedCount = 0;
    const otherIds = otherMembers.map((m) => m.userId);
    if (otherIds.length) {
      const tokens = await this.database.db
        .select()
        .from(userPushTokens)
        .where(inArray(userPushTokens.userId, otherIds));
      const expoTokens = tokens
        .map((t) => t.expoPushToken)
        .filter((t) => t.startsWith('ExponentPushToken[') || t.startsWith('ExpoPushToken['));
      notifiedCount = expoTokens.length;

      if (expoTokens.length && process.env.NODE_ENV !== 'test') {
        const senderName = sender?.fullName || sender?.username || 'A family member';
        const messages = expoTokens.map((to) => ({
          to,
          sound: 'default',
          priority: 'high',
          title: `SOS Alert from ${senderName}`,
          body: input.message || 'Needs urgent help. Open Arogio Family to view location.',
          data: { type: 'family_sos', eventId: created!.id },
        }));
        void fetch('https://exp.host/--/api/v2/push/send', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(messages),
        }).catch(() => {});
      }
    }

    return {
      eventId: created!.id,
      notifiedCount,
      createdAt: created!.createdAt.toISOString(),
    };
  }

  async getRecentSos(userId: string) {
    const membership = await this.getAcceptedMembership(userId);
    if (!membership) return { events: [] };

    const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const events = await this.database.db
      .select({
        id: familySosEvents.id,
        triggeredByUserId: familySosEvents.triggeredByUserId,
        triggeredByName: userAccounts.fullName,
        triggeredByUsername: userAccounts.username,
        latitude: familySosEvents.latitude,
        longitude: familySosEvents.longitude,
        bloodGroup: familySosEvents.bloodGroup,
        message: familySosEvents.message,
        createdAt: familySosEvents.createdAt,
      })
      .from(familySosEvents)
      .innerJoin(userAccounts, eq(userAccounts.id, familySosEvents.triggeredByUserId))
      .where(
        and(
          eq(familySosEvents.familyId, membership.familyId),
          gte(familySosEvents.createdAt, since),
        ),
      )
      .orderBy(desc(familySosEvents.createdAt))
      .limit(10);

    return { events };
  }

  async nudgeMember(userId: string, input: NudgeMemberDto) {
    const membership = await this.getAcceptedMembership(userId);
    if (!membership) {
      throw new ApiError('NOT_IN_FAMILY', 'Join or create a family first', HttpStatus.NOT_FOUND);
    }

    const [targetMember] = await this.database.db
      .select()
      .from(familyMembers)
      .where(
        and(
          eq(familyMembers.familyId, membership.familyId),
          eq(familyMembers.userId, input.targetUserId),
          eq(familyMembers.status, 'accepted'),
        ),
      )
      .limit(1);

    if (!targetMember) {
      throw new ApiError('MEMBER_NOT_FOUND', 'Family member not found', HttpStatus.NOT_FOUND);
    }

    const [sender] = await this.database.db
      .select()
      .from(userAccounts)
      .where(eq(userAccounts.id, userId))
      .limit(1);
    const [tokenRow] = await this.database.db
      .select()
      .from(userPushTokens)
      .where(eq(userPushTokens.userId, input.targetUserId))
      .limit(1);

    const hasValidToken =
      tokenRow?.expoPushToken &&
      (tokenRow.expoPushToken.startsWith('ExponentPushToken[') ||
        tokenRow.expoPushToken.startsWith('ExpoPushToken['));

    if (hasValidToken && process.env.NODE_ENV !== 'test') {
      const senderName = sender?.fullName || sender?.username || 'Family';
      void fetch('https://exp.host/--/api/v2/push/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify([
          {
            to: tokenRow.expoPushToken,
            sound: 'default',
            priority: 'high',
            title: `Medicine reminder from ${senderName}`,
            body: `Please take your ${input.time} ${input.medicineName} dose.`,
            data: { type: 'medicine_nudge', time: input.time },
          },
        ]),
      }).catch(() => {});
    }

    return { sent: Boolean(hasValidToken) };
  }
}
