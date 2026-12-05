import type { RequestUser } from '../../../common/authentication/request-user';
import { CreateFamilyDto, InviteFamilyMemberDto, JoinFamilyDto, NudgeMemberDto, RegisterPushTokenDto, RespondInviteDto, TriggerSosDto, UpdateSharingDto } from '../requests/families.dto';
import { FamiliesService } from '../services/families.service';
export declare class FamiliesController {
    private readonly families;
    constructor(families: FamiliesService);
    getMine(user: RequestUser): Promise<{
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
    getOverview(user: RequestUser): Promise<{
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
    getWeeklyDigest(user: RequestUser): Promise<{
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
    create(user: RequestUser, input: CreateFamilyDto): Promise<{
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
    invite(user: RequestUser, input: InviteFamilyMemberDto): Promise<{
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
    join(user: RequestUser, input: JoinFamilyDto): Promise<{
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
    respond(user: RequestUser, memberId: string, input: RespondInviteDto): Promise<{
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
    updateSharing(user: RequestUser, input: UpdateSharingDto): Promise<{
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
    removeMember(user: RequestUser, memberId: string): Promise<{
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
    registerPushToken(user: RequestUser, input: RegisterPushTokenDto): Promise<{
        saved: boolean;
    }>;
    triggerSos(user: RequestUser, input: TriggerSosDto): Promise<{
        eventId: string;
        notifiedCount: number;
        createdAt: string;
    }>;
    getRecentSos(user: RequestUser): Promise<{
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
    nudge(user: RequestUser, input: NudgeMemberDto): Promise<{
        sent: boolean;
    }>;
}
