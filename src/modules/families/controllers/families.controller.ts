import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../../common/authentication/current-user.decorator';
import { JwtAuthGuard } from '../../../common/authentication/jwt-auth.guard';
import type { RequestUser } from '../../../common/authentication/request-user';
import {
  CreateFamilyDto,
  InviteFamilyMemberDto,
  JoinFamilyDto,
  NudgeMemberDto,
  RegisterPushTokenDto,
  RespondInviteDto,
  TriggerSosDto,
  UpdateSharingDto,
} from '../requests/families.dto';
import { FamiliesService } from '../services/families.service';

@ApiTags('families')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('families')
export class FamiliesController {
  constructor(private readonly families: FamiliesService) {}

  @Get('mine')
  @ApiOperation({ summary: 'Get current user family, members, and pending invites' })
  getMine(@CurrentUser() user: RequestUser) {
    return this.families.getMyFamily(user.userId);
  }

  @Get('overview')
  @ApiOperation({ summary: 'Get today medicine and activity overview for consenting family members' })
  getOverview(@CurrentUser() user: RequestUser) {
    return this.families.getFamilyOverview(user.userId);
  }

  @Get('weekly-digest')
  @ApiOperation({ summary: 'Get 7-day medicine adherence, low-stock alerts, and activity digest' })
  getWeeklyDigest(@CurrentUser() user: RequestUser) {
    return this.families.getWeeklyDigest(user.userId);
  }

  @Post()
  @ApiOperation({ summary: 'Create a new family' })
  create(@CurrentUser() user: RequestUser, @Body() input: CreateFamilyDto) {
    return this.families.createFamily(user.userId, input);
  }

  @Post('invite')
  @ApiOperation({ summary: 'Invite a user to your family by unique username' })
  invite(@CurrentUser() user: RequestUser, @Body() input: InviteFamilyMemberDto) {
    return this.families.inviteByUsername(user.userId, input);
  }

  @Post('join')
  @ApiOperation({ summary: 'Join a family using its invite code' })
  join(@CurrentUser() user: RequestUser, @Body() input: JoinFamilyDto) {
    return this.families.joinByCode(user.userId, input);
  }

  @Post('invites/:memberId/respond')
  @ApiOperation({ summary: 'Accept or decline a pending family invitation' })
  respond(
    @CurrentUser() user: RequestUser,
    @Param('memberId', ParseUUIDPipe) memberId: string,
    @Body() input: RespondInviteDto,
  ) {
    return this.families.respondToInvite(user.userId, memberId, input.action);
  }

  @Patch('preferences')
  @ApiOperation({ summary: 'Update your medicine and activity sharing preferences' })
  updateSharing(@CurrentUser() user: RequestUser, @Body() input: UpdateSharingDto) {
    return this.families.updateSharing(user.userId, input);
  }

  @Delete('members/:memberId')
  @ApiOperation({ summary: 'Remove a family member or leave the family' })
  removeMember(
    @CurrentUser() user: RequestUser,
    @Param('memberId', ParseUUIDPipe) memberId: string,
  ) {
    return this.families.removeMember(user.userId, memberId);
  }

  @Post('push-token')
  @ApiOperation({ summary: 'Register Expo push token for family SOS and caregiver alerts' })
  registerPushToken(@CurrentUser() user: RequestUser, @Body() input: RegisterPushTokenDto) {
    return this.families.registerPushToken(user.userId, input);
  }

  @Post('sos')
  @ApiOperation({ summary: 'Send an urgent SOS alert with optional GPS coordinates to your family' })
  triggerSos(@CurrentUser() user: RequestUser, @Body() input: TriggerSosDto) {
    return this.families.triggerSos(user.userId, input);
  }

  @Get('sos/recent')
  @ApiOperation({ summary: 'List family SOS alerts from the last 24 hours' })
  getRecentSos(@CurrentUser() user: RequestUser) {
    return this.families.getRecentSos(user.userId);
  }

  @Post('nudge')
  @ApiOperation({ summary: 'Send a gentle medicine reminder push notification to a family member' })
  nudge(@CurrentUser() user: RequestUser, @Body() input: NudgeMemberDto) {
    return this.families.nudgeMember(user.userId, input);
  }
}
