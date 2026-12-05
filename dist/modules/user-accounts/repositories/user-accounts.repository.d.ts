import { DatabaseService } from '../../../database/database.service';
import { type User } from '../../../database/schema';
import type { HeightUnit, WeightUnit } from '../../../common/health-measurements/measurements';
export declare class UserAccountsRepository {
    private readonly database;
    constructor(database: DatabaseService);
    softDelete(id: string): Promise<{
        deletionRequestedAt: string;
        recoverableUntil: string;
    } | undefined>;
    findById(id: string): Promise<User | undefined>;
    findByUsername(username: string): Promise<User | undefined>;
    applyReferral(userId: string, code: string): Promise<{
        kind: 'saved';
        user: User;
    } | {
        kind: 'unavailable' | 'closed' | 'invalid' | 'self' | 'already-set';
    }>;
    updateProfile(id: string, changes: {
        profileSetup?: Record<string, unknown>;
        profileCompletedAt?: Date;
        fullName?: string;
        username?: string;
        heightValue?: number;
        heightUnit?: HeightUnit;
        weightValue?: number;
        weightUnit?: WeightUnit;
        heightCm?: number;
        weightKg?: number;
    }): Promise<User | undefined>;
}
