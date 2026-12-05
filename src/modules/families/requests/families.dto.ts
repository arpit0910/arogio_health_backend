import { Transform } from 'class-transformer';
import { IsBoolean, IsIn, IsNumber, IsOptional, IsString, IsUUID, Matches, Max, MaxLength, Min, MinLength } from 'class-validator';

const trim = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim() : value;

const normalizeUsername = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim().toLowerCase().replace(/^@+/, '') : value;

const normalizeCode = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim().toUpperCase() : value;

export class CreateFamilyDto {
  @Transform(trim)
  @IsString()
  @MinLength(2)
  @MaxLength(60)
  name!: string;

  @Transform(trim)
  @IsOptional()
  @IsString()
  @MaxLength(40)
  relationLabel?: string;
}

export class InviteFamilyMemberDto {
  @Transform(normalizeUsername)
  @IsString()
  @MinLength(3)
  @MaxLength(30)
  @Matches(/^[a-z0-9_]+$/)
  username!: string;

  @Transform(trim)
  @IsOptional()
  @IsString()
  @MaxLength(40)
  relationLabel?: string;
}

export class JoinFamilyDto {
  @Transform(normalizeCode)
  @IsString()
  @MinLength(4)
  @MaxLength(16)
  inviteCode!: string;

  @Transform(trim)
  @IsOptional()
  @IsString()
  @MaxLength(40)
  relationLabel?: string;
}

export class RespondInviteDto {
  @IsIn(['accept', 'decline'])
  action!: 'accept' | 'decline';
}

export class UpdateSharingDto {
  @IsOptional()
  @IsBoolean()
  shareMedicines?: boolean;

  @IsOptional()
  @IsBoolean()
  shareActivity?: boolean;
}

export class RegisterPushTokenDto {
  @Transform(trim)
  @IsString()
  @MinLength(10)
  @MaxLength(255)
  token!: string;

  @IsOptional()
  @IsIn(['android', 'ios', 'web'])
  platform?: 'android' | 'ios' | 'web';
}

export class TriggerSosDto {
  @IsOptional()
  @IsNumber()
  @Min(-90)
  @Max(90)
  latitude?: number;

  @IsOptional()
  @IsNumber()
  @Min(-180)
  @Max(180)
  longitude?: number;

  @Transform(trim)
  @IsOptional()
  @IsString()
  @MaxLength(300)
  message?: string;
}

export class NudgeMemberDto {
  @IsUUID()
  targetUserId!: string;

  @Transform(trim)
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  medicineName!: string;

  @Transform(trim)
  @IsString()
  @Matches(/^([01][0-9]|2[0-3]):[0-5][0-9]$/)
  time!: string;
}
