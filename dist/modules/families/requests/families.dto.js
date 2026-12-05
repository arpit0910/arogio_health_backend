"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.NudgeMemberDto = exports.TriggerSosDto = exports.RegisterPushTokenDto = exports.UpdateSharingDto = exports.RespondInviteDto = exports.JoinFamilyDto = exports.InviteFamilyMemberDto = exports.CreateFamilyDto = void 0;
const class_transformer_1 = require("class-transformer");
const class_validator_1 = require("class-validator");
const trim = ({ value }) => typeof value === 'string' ? value.trim() : value;
const normalizeUsername = ({ value }) => typeof value === 'string' ? value.trim().toLowerCase().replace(/^@+/, '') : value;
const normalizeCode = ({ value }) => typeof value === 'string' ? value.trim().toUpperCase() : value;
class CreateFamilyDto {
    name;
    relationLabel;
}
exports.CreateFamilyDto = CreateFamilyDto;
__decorate([
    (0, class_transformer_1.Transform)(trim),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MinLength)(2),
    (0, class_validator_1.MaxLength)(60),
    __metadata("design:type", String)
], CreateFamilyDto.prototype, "name", void 0);
__decorate([
    (0, class_transformer_1.Transform)(trim),
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(40),
    __metadata("design:type", String)
], CreateFamilyDto.prototype, "relationLabel", void 0);
class InviteFamilyMemberDto {
    username;
    relationLabel;
}
exports.InviteFamilyMemberDto = InviteFamilyMemberDto;
__decorate([
    (0, class_transformer_1.Transform)(normalizeUsername),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MinLength)(3),
    (0, class_validator_1.MaxLength)(30),
    (0, class_validator_1.Matches)(/^[a-z0-9_]+$/),
    __metadata("design:type", String)
], InviteFamilyMemberDto.prototype, "username", void 0);
__decorate([
    (0, class_transformer_1.Transform)(trim),
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(40),
    __metadata("design:type", String)
], InviteFamilyMemberDto.prototype, "relationLabel", void 0);
class JoinFamilyDto {
    inviteCode;
    relationLabel;
}
exports.JoinFamilyDto = JoinFamilyDto;
__decorate([
    (0, class_transformer_1.Transform)(normalizeCode),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MinLength)(4),
    (0, class_validator_1.MaxLength)(16),
    __metadata("design:type", String)
], JoinFamilyDto.prototype, "inviteCode", void 0);
__decorate([
    (0, class_transformer_1.Transform)(trim),
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(40),
    __metadata("design:type", String)
], JoinFamilyDto.prototype, "relationLabel", void 0);
class RespondInviteDto {
    action;
}
exports.RespondInviteDto = RespondInviteDto;
__decorate([
    (0, class_validator_1.IsIn)(['accept', 'decline']),
    __metadata("design:type", String)
], RespondInviteDto.prototype, "action", void 0);
class UpdateSharingDto {
    shareMedicines;
    shareActivity;
}
exports.UpdateSharingDto = UpdateSharingDto;
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsBoolean)(),
    __metadata("design:type", Boolean)
], UpdateSharingDto.prototype, "shareMedicines", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsBoolean)(),
    __metadata("design:type", Boolean)
], UpdateSharingDto.prototype, "shareActivity", void 0);
class RegisterPushTokenDto {
    token;
    platform;
}
exports.RegisterPushTokenDto = RegisterPushTokenDto;
__decorate([
    (0, class_transformer_1.Transform)(trim),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MinLength)(10),
    (0, class_validator_1.MaxLength)(255),
    __metadata("design:type", String)
], RegisterPushTokenDto.prototype, "token", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsIn)(['android', 'ios', 'web']),
    __metadata("design:type", String)
], RegisterPushTokenDto.prototype, "platform", void 0);
class TriggerSosDto {
    latitude;
    longitude;
    message;
}
exports.TriggerSosDto = TriggerSosDto;
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsNumber)(),
    (0, class_validator_1.Min)(-90),
    (0, class_validator_1.Max)(90),
    __metadata("design:type", Number)
], TriggerSosDto.prototype, "latitude", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsNumber)(),
    (0, class_validator_1.Min)(-180),
    (0, class_validator_1.Max)(180),
    __metadata("design:type", Number)
], TriggerSosDto.prototype, "longitude", void 0);
__decorate([
    (0, class_transformer_1.Transform)(trim),
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(300),
    __metadata("design:type", String)
], TriggerSosDto.prototype, "message", void 0);
class NudgeMemberDto {
    targetUserId;
    medicineName;
    time;
}
exports.NudgeMemberDto = NudgeMemberDto;
__decorate([
    (0, class_validator_1.IsUUID)(),
    __metadata("design:type", String)
], NudgeMemberDto.prototype, "targetUserId", void 0);
__decorate([
    (0, class_transformer_1.Transform)(trim),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MinLength)(1),
    (0, class_validator_1.MaxLength)(120),
    __metadata("design:type", String)
], NudgeMemberDto.prototype, "medicineName", void 0);
__decorate([
    (0, class_transformer_1.Transform)(trim),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.Matches)(/^([01][0-9]|2[0-3]):[0-5][0-9]$/),
    __metadata("design:type", String)
], NudgeMemberDto.prototype, "time", void 0);
//# sourceMappingURL=families.dto.js.map