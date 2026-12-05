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
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.FamiliesController = void 0;
const common_1 = require("@nestjs/common");
const swagger_1 = require("@nestjs/swagger");
const current_user_decorator_1 = require("../../../common/authentication/current-user.decorator");
const jwt_auth_guard_1 = require("../../../common/authentication/jwt-auth.guard");
const families_dto_1 = require("../requests/families.dto");
const families_service_1 = require("../services/families.service");
let FamiliesController = class FamiliesController {
    families;
    constructor(families) {
        this.families = families;
    }
    getMine(user) {
        return this.families.getMyFamily(user.userId);
    }
    getOverview(user) {
        return this.families.getFamilyOverview(user.userId);
    }
    getWeeklyDigest(user) {
        return this.families.getWeeklyDigest(user.userId);
    }
    create(user, input) {
        return this.families.createFamily(user.userId, input);
    }
    invite(user, input) {
        return this.families.inviteByUsername(user.userId, input);
    }
    join(user, input) {
        return this.families.joinByCode(user.userId, input);
    }
    respond(user, memberId, input) {
        return this.families.respondToInvite(user.userId, memberId, input.action);
    }
    updateSharing(user, input) {
        return this.families.updateSharing(user.userId, input);
    }
    removeMember(user, memberId) {
        return this.families.removeMember(user.userId, memberId);
    }
    registerPushToken(user, input) {
        return this.families.registerPushToken(user.userId, input);
    }
    triggerSos(user, input) {
        return this.families.triggerSos(user.userId, input);
    }
    getRecentSos(user) {
        return this.families.getRecentSos(user.userId);
    }
    nudge(user, input) {
        return this.families.nudgeMember(user.userId, input);
    }
};
exports.FamiliesController = FamiliesController;
__decorate([
    (0, common_1.Get)('mine'),
    (0, swagger_1.ApiOperation)({ summary: 'Get current user family, members, and pending invites' }),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], FamiliesController.prototype, "getMine", null);
__decorate([
    (0, common_1.Get)('overview'),
    (0, swagger_1.ApiOperation)({ summary: 'Get today medicine and activity overview for consenting family members' }),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], FamiliesController.prototype, "getOverview", null);
__decorate([
    (0, common_1.Get)('weekly-digest'),
    (0, swagger_1.ApiOperation)({ summary: 'Get 7-day medicine adherence, low-stock alerts, and activity digest' }),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], FamiliesController.prototype, "getWeeklyDigest", null);
__decorate([
    (0, common_1.Post)(),
    (0, swagger_1.ApiOperation)({ summary: 'Create a new family' }),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, families_dto_1.CreateFamilyDto]),
    __metadata("design:returntype", void 0)
], FamiliesController.prototype, "create", null);
__decorate([
    (0, common_1.Post)('invite'),
    (0, swagger_1.ApiOperation)({ summary: 'Invite a user to your family by unique username' }),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, families_dto_1.InviteFamilyMemberDto]),
    __metadata("design:returntype", void 0)
], FamiliesController.prototype, "invite", null);
__decorate([
    (0, common_1.Post)('join'),
    (0, swagger_1.ApiOperation)({ summary: 'Join a family using its invite code' }),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, families_dto_1.JoinFamilyDto]),
    __metadata("design:returntype", void 0)
], FamiliesController.prototype, "join", null);
__decorate([
    (0, common_1.Post)('invites/:memberId/respond'),
    (0, swagger_1.ApiOperation)({ summary: 'Accept or decline a pending family invitation' }),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('memberId', common_1.ParseUUIDPipe)),
    __param(2, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, families_dto_1.RespondInviteDto]),
    __metadata("design:returntype", void 0)
], FamiliesController.prototype, "respond", null);
__decorate([
    (0, common_1.Patch)('preferences'),
    (0, swagger_1.ApiOperation)({ summary: 'Update your medicine and activity sharing preferences' }),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, families_dto_1.UpdateSharingDto]),
    __metadata("design:returntype", void 0)
], FamiliesController.prototype, "updateSharing", null);
__decorate([
    (0, common_1.Delete)('members/:memberId'),
    (0, swagger_1.ApiOperation)({ summary: 'Remove a family member or leave the family' }),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Param)('memberId', common_1.ParseUUIDPipe)),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String]),
    __metadata("design:returntype", void 0)
], FamiliesController.prototype, "removeMember", null);
__decorate([
    (0, common_1.Post)('push-token'),
    (0, swagger_1.ApiOperation)({ summary: 'Register Expo push token for family SOS and caregiver alerts' }),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, families_dto_1.RegisterPushTokenDto]),
    __metadata("design:returntype", void 0)
], FamiliesController.prototype, "registerPushToken", null);
__decorate([
    (0, common_1.Post)('sos'),
    (0, swagger_1.ApiOperation)({ summary: 'Send an urgent SOS alert with optional GPS coordinates to your family' }),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, families_dto_1.TriggerSosDto]),
    __metadata("design:returntype", void 0)
], FamiliesController.prototype, "triggerSos", null);
__decorate([
    (0, common_1.Get)('sos/recent'),
    (0, swagger_1.ApiOperation)({ summary: 'List family SOS alerts from the last 24 hours' }),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], FamiliesController.prototype, "getRecentSos", null);
__decorate([
    (0, common_1.Post)('nudge'),
    (0, swagger_1.ApiOperation)({ summary: 'Send a gentle medicine reminder push notification to a family member' }),
    __param(0, (0, current_user_decorator_1.CurrentUser)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, families_dto_1.NudgeMemberDto]),
    __metadata("design:returntype", void 0)
], FamiliesController.prototype, "nudge", null);
exports.FamiliesController = FamiliesController = __decorate([
    (0, swagger_1.ApiTags)('families'),
    (0, swagger_1.ApiBearerAuth)(),
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard),
    (0, common_1.Controller)('families'),
    __metadata("design:paramtypes", [families_service_1.FamiliesService])
], FamiliesController);
//# sourceMappingURL=families.controller.js.map