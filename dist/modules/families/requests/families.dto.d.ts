export declare class CreateFamilyDto {
    name: string;
    relationLabel?: string;
}
export declare class InviteFamilyMemberDto {
    username: string;
    relationLabel?: string;
}
export declare class JoinFamilyDto {
    inviteCode: string;
    relationLabel?: string;
}
export declare class RespondInviteDto {
    action: 'accept' | 'decline';
}
export declare class UpdateSharingDto {
    shareMedicines?: boolean;
    shareActivity?: boolean;
}
export declare class RegisterPushTokenDto {
    token: string;
    platform?: 'android' | 'ios' | 'web';
}
export declare class TriggerSosDto {
    latitude?: number;
    longitude?: number;
    message?: string;
}
export declare class NudgeMemberDto {
    targetUserId: string;
    medicineName: string;
    time: string;
}
