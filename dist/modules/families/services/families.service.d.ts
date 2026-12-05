import { DatabaseService } from '../../../database/database.service';
import type { CreateFamilyDto, InviteFamilyMemberDto, JoinFamilyDto, NudgeMemberDto, RegisterPushTokenDto, TriggerSosDto, UpdateSharingDto } from '../requests/families.dto';
export declare class FamiliesService {
    private readonly database;
    constructor(database: DatabaseService);
    private getAcceptedMembership;
    getMyFamily(userId: string): Promise<{
        family: {
            id: string;
            name: string;
            inviteCode: string;
            myRole: "admin" | "member";
            myShareMedicines: boolean;
            myShareActivity: boolean;
        } | null;
        members: {
            memberId: string;
            userId: string;
            fullName: string | null;
            username: string | null;
            role: "admin" | "member";
            status: "pending" | "accepted";
            relationLabel: string | null;
            shareMedicines: boolean;
            shareActivity: boolean;
            joinedAt: Date | null;
        }[];
        pendingInvites: {
            memberId: string;
            familyId: string;
            familyName: string;
            relationLabel: string | null;
            invitedByName: string | null;
            invitedByUsername: string | null;
            createdAt: Date;
        }[];
    }>;
    createFamily(userId: string, input: CreateFamilyDto): Promise<{
        family: {
            id: string;
            name: string;
            inviteCode: string;
            myRole: "admin" | "member";
            myShareMedicines: boolean;
            myShareActivity: boolean;
        } | null;
        members: {
            memberId: string;
            userId: string;
            fullName: string | null;
            username: string | null;
            role: "admin" | "member";
            status: "pending" | "accepted";
            relationLabel: string | null;
            shareMedicines: boolean;
            shareActivity: boolean;
            joinedAt: Date | null;
        }[];
        pendingInvites: {
            memberId: string;
            familyId: string;
            familyName: string;
            relationLabel: string | null;
            invitedByName: string | null;
            invitedByUsername: string | null;
            createdAt: Date;
        }[];
    }>;
    inviteByUsername(userId: string, input: InviteFamilyMemberDto): Promise<{
        family: {
            id: string;
            name: string;
            inviteCode: string;
            myRole: "admin" | "member";
            myShareMedicines: boolean;
            myShareActivity: boolean;
        } | null;
        members: {
            memberId: string;
            userId: string;
            fullName: string | null;
            username: string | null;
            role: "admin" | "member";
            status: "pending" | "accepted";
            relationLabel: string | null;
            shareMedicines: boolean;
            shareActivity: boolean;
            joinedAt: Date | null;
        }[];
        pendingInvites: {
            memberId: string;
            familyId: string;
            familyName: string;
            relationLabel: string | null;
            invitedByName: string | null;
            invitedByUsername: string | null;
            createdAt: Date;
        }[];
    }>;
    joinByCode(userId: string, input: JoinFamilyDto): Promise<{
        family: {
            id: string;
            name: string;
            inviteCode: string;
            myRole: "admin" | "member";
            myShareMedicines: boolean;
            myShareActivity: boolean;
        } | null;
        members: {
            memberId: string;
            userId: string;
            fullName: string | null;
            username: string | null;
            role: "admin" | "member";
            status: "pending" | "accepted";
            relationLabel: string | null;
            shareMedicines: boolean;
            shareActivity: boolean;
            joinedAt: Date | null;
        }[];
        pendingInvites: {
            memberId: string;
            familyId: string;
            familyName: string;
            relationLabel: string | null;
            invitedByName: string | null;
            invitedByUsername: string | null;
            createdAt: Date;
        }[];
    }>;
    respondToInvite(userId: string, memberId: string, action: 'accept' | 'decline'): Promise<{
        family: {
            id: string;
            name: string;
            inviteCode: string;
            myRole: "admin" | "member";
            myShareMedicines: boolean;
            myShareActivity: boolean;
        } | null;
        members: {
            memberId: string;
            userId: string;
            fullName: string | null;
            username: string | null;
            role: "admin" | "member";
            status: "pending" | "accepted";
            relationLabel: string | null;
            shareMedicines: boolean;
            shareActivity: boolean;
            joinedAt: Date | null;
        }[];
        pendingInvites: {
            memberId: string;
            familyId: string;
            familyName: string;
            relationLabel: string | null;
            invitedByName: string | null;
            invitedByUsername: string | null;
            createdAt: Date;
        }[];
    }>;
    updateSharing(userId: string, input: UpdateSharingDto): Promise<{
        family: {
            id: string;
            name: string;
            inviteCode: string;
            myRole: "admin" | "member";
            myShareMedicines: boolean;
            myShareActivity: boolean;
        } | null;
        members: {
            memberId: string;
            userId: string;
            fullName: string | null;
            username: string | null;
            role: "admin" | "member";
            status: "pending" | "accepted";
            relationLabel: string | null;
            shareMedicines: boolean;
            shareActivity: boolean;
            joinedAt: Date | null;
        }[];
        pendingInvites: {
            memberId: string;
            familyId: string;
            familyName: string;
            relationLabel: string | null;
            invitedByName: string | null;
            invitedByUsername: string | null;
            createdAt: Date;
        }[];
    }>;
    removeMember(userId: string, memberId: string): Promise<{
        family: {
            id: string;
            name: string;
            inviteCode: string;
            myRole: "admin" | "member";
            myShareMedicines: boolean;
            myShareActivity: boolean;
        } | null;
        members: {
            memberId: string;
            userId: string;
            fullName: string | null;
            username: string | null;
            role: "admin" | "member";
            status: "pending" | "accepted";
            relationLabel: string | null;
            shareMedicines: boolean;
            shareActivity: boolean;
            joinedAt: Date | null;
        }[];
        pendingInvites: {
            memberId: string;
            familyId: string;
            familyName: string;
            relationLabel: string | null;
            invitedByName: string | null;
            invitedByUsername: string | null;
            createdAt: Date;
        }[];
    }>;
    getFamilyOverview(userId: string): Promise<{
        today: string;
        members: {
            memberId: string;
            userId: string;
            fullName: string | null;
            username: string | null;
            role: "admin" | "member";
            relationLabel: string | null;
            isSelf: boolean;
            medicines: {
                shared: boolean;
                totalDoses: number;
                takenDoses: number;
                doses: {
                    medicineId: string;
                    name: string;
                    time: string;
                    amount: string;
                    status: string;
                }[];
            };
            activity: {
                shared: boolean;
                steps: number | null;
                stepGoal: number | null;
                activeMinutes: number | null;
                waterMl: number;
                waterGoalMl: number | null;
            };
        }[];
    }>;
    getWeeklyDigest(userId: string): Promise<{
        weekStart: string;
        weekEnd: string;
        members: {
            memberId: string;
            userId: string;
            fullName: string | null;
            username: string | null;
            relationLabel: string | null;
            isSelf: boolean;
            medicines: {
                shared: boolean;
                takenDoses: number;
                scheduledDoses: number;
                adherencePercent: number | null;
                lowStockMedicines: {
                    id: string;
                    name: string;
                    stock: number;
                }[];
            };
            activity: {
                shared: boolean;
                avgDailySteps: number | null;
                activeDays: number;
                waterGoalDays: number;
            };
        }[];
    }>;
    registerPushToken(userId: string, input: RegisterPushTokenDto): Promise<{
        saved: boolean;
    }>;
    triggerSos(userId: string, input: TriggerSosDto): Promise<{
        eventId: string;
        notifiedCount: number;
        createdAt: string;
    }>;
    getRecentSos(userId: string): Promise<{
        events: {
            id: string;
            triggeredByUserId: string;
            triggeredByName: string | null;
            triggeredByUsername: string | null;
            latitude: number | null;
            longitude: number | null;
            bloodGroup: string | null;
            message: string | null;
            createdAt: Date;
        }[];
    }>;
    nudgeMember(userId: string, input: NudgeMemberDto): Promise<{
        sent: boolean;
    }>;
}
