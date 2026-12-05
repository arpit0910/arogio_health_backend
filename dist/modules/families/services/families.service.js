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
exports.FamiliesService = void 0;
const common_1 = require("@nestjs/common");
const drizzle_orm_1 = require("drizzle-orm");
const api_error_1 = require("../../../common/errors/api-error");
const database_service_1 = require("../../../database/database.service");
const schema_1 = require("../../../database/schema");
const personal_wellness_domain_1 = require("../../personal-wellness/domain/personal-wellness.domain");
let FamiliesService = class FamiliesService {
    database;
    constructor(database) {
        this.database = database;
    }
    async getAcceptedMembership(userId) {
        const [row] = await this.database.db
            .select()
            .from(schema_1.familyMembers)
            .where((0, drizzle_orm_1.and)((0, drizzle_orm_1.eq)(schema_1.familyMembers.userId, userId), (0, drizzle_orm_1.eq)(schema_1.familyMembers.status, 'accepted')))
            .limit(1);
        return row;
    }
    async getMyFamily(userId) {
        const membership = await this.getAcceptedMembership(userId);
        const pendingRows = await this.database.db
            .select({
            memberId: schema_1.familyMembers.id,
            familyId: schema_1.families.id,
            familyName: schema_1.families.name,
            relationLabel: schema_1.familyMembers.relationLabel,
            invitedByName: schema_1.userAccounts.fullName,
            invitedByUsername: schema_1.userAccounts.username,
            createdAt: schema_1.familyMembers.createdAt,
        })
            .from(schema_1.familyMembers)
            .innerJoin(schema_1.families, (0, drizzle_orm_1.eq)(schema_1.families.id, schema_1.familyMembers.familyId))
            .innerJoin(schema_1.userAccounts, (0, drizzle_orm_1.eq)(schema_1.userAccounts.id, schema_1.familyMembers.invitedByUserId))
            .where((0, drizzle_orm_1.and)((0, drizzle_orm_1.eq)(schema_1.familyMembers.userId, userId), (0, drizzle_orm_1.eq)(schema_1.familyMembers.status, 'pending')));
        if (!membership) {
            return { family: null, members: [], pendingInvites: pendingRows };
        }
        const [family] = await this.database.db
            .select()
            .from(schema_1.families)
            .where((0, drizzle_orm_1.eq)(schema_1.families.id, membership.familyId))
            .limit(1);
        const members = await this.database.db
            .select({
            memberId: schema_1.familyMembers.id,
            userId: schema_1.userAccounts.id,
            fullName: schema_1.userAccounts.fullName,
            username: schema_1.userAccounts.username,
            role: schema_1.familyMembers.role,
            status: schema_1.familyMembers.status,
            relationLabel: schema_1.familyMembers.relationLabel,
            shareMedicines: schema_1.familyMembers.shareMedicines,
            shareActivity: schema_1.familyMembers.shareActivity,
            joinedAt: schema_1.familyMembers.joinedAt,
        })
            .from(schema_1.familyMembers)
            .innerJoin(schema_1.userAccounts, (0, drizzle_orm_1.eq)(schema_1.userAccounts.id, schema_1.familyMembers.userId))
            .where((0, drizzle_orm_1.eq)(schema_1.familyMembers.familyId, membership.familyId));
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
    async createFamily(userId, input) {
        const existing = await this.getAcceptedMembership(userId);
        if (existing) {
            throw new api_error_1.ApiError('ALREADY_IN_FAMILY', 'You already belong to a family', common_1.HttpStatus.CONFLICT);
        }
        await this.database.db.transaction(async (tx) => {
            const [created] = await tx
                .insert(schema_1.families)
                .values({ name: input.name, createdByUserId: userId })
                .returning();
            await tx.insert(schema_1.familyMembers).values({
                familyId: created.id,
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
    async inviteByUsername(userId, input) {
        const membership = await this.getAcceptedMembership(userId);
        if (!membership || membership.role !== 'admin') {
            throw new api_error_1.ApiError('FAMILY_ADMIN_REQUIRED', 'Only a family admin can invite members', common_1.HttpStatus.FORBIDDEN);
        }
        const [target] = await this.database.db
            .select()
            .from(schema_1.userAccounts)
            .where((0, drizzle_orm_1.and)((0, drizzle_orm_1.eq)(schema_1.userAccounts.username, input.username), (0, drizzle_orm_1.eq)(schema_1.userAccounts.status, 'active')))
            .limit(1);
        if (!target) {
            throw new api_error_1.ApiError('USER_NOT_FOUND', 'No active user found with that username', common_1.HttpStatus.NOT_FOUND);
        }
        if (target.id === userId) {
            throw new api_error_1.ApiError('CANNOT_INVITE_SELF', 'You are already in this family', common_1.HttpStatus.BAD_REQUEST);
        }
        const [existingInFamily] = await this.database.db
            .select()
            .from(schema_1.familyMembers)
            .where((0, drizzle_orm_1.and)((0, drizzle_orm_1.eq)(schema_1.familyMembers.familyId, membership.familyId), (0, drizzle_orm_1.eq)(schema_1.familyMembers.userId, target.id)))
            .limit(1);
        if (existingInFamily) {
            throw new api_error_1.ApiError('ALREADY_INVITED', 'This user is already a member or has a pending invite', common_1.HttpStatus.CONFLICT);
        }
        await this.database.db.insert(schema_1.familyMembers).values({
            familyId: membership.familyId,
            userId: target.id,
            role: 'member',
            status: 'pending',
            relationLabel: input.relationLabel ?? null,
            invitedByUserId: userId,
        });
        return this.getMyFamily(userId);
    }
    async joinByCode(userId, input) {
        const existing = await this.getAcceptedMembership(userId);
        if (existing) {
            throw new api_error_1.ApiError('ALREADY_IN_FAMILY', 'Leave your current family first', common_1.HttpStatus.CONFLICT);
        }
        const [family] = await this.database.db
            .select()
            .from(schema_1.families)
            .where((0, drizzle_orm_1.eq)(schema_1.families.inviteCode, input.inviteCode))
            .limit(1);
        if (!family) {
            throw new api_error_1.ApiError('FAMILY_NOT_FOUND', 'Invalid family invite code', common_1.HttpStatus.NOT_FOUND);
        }
        await this.database.db
            .insert(schema_1.familyMembers)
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
            target: [schema_1.familyMembers.familyId, schema_1.familyMembers.userId],
            set: {
                status: 'accepted',
                relationLabel: input.relationLabel ?? null,
                joinedAt: new Date(),
                updatedAt: new Date(),
            },
        });
        return this.getMyFamily(userId);
    }
    async respondToInvite(userId, memberId, action) {
        const [invite] = await this.database.db
            .select()
            .from(schema_1.familyMembers)
            .where((0, drizzle_orm_1.and)((0, drizzle_orm_1.eq)(schema_1.familyMembers.id, memberId), (0, drizzle_orm_1.eq)(schema_1.familyMembers.userId, userId), (0, drizzle_orm_1.eq)(schema_1.familyMembers.status, 'pending')))
            .limit(1);
        if (!invite) {
            throw new api_error_1.ApiError('INVITE_NOT_FOUND', 'Family invite not found', common_1.HttpStatus.NOT_FOUND);
        }
        if (action === 'decline') {
            await this.database.db.delete(schema_1.familyMembers).where((0, drizzle_orm_1.eq)(schema_1.familyMembers.id, memberId));
            return this.getMyFamily(userId);
        }
        const existing = await this.getAcceptedMembership(userId);
        if (existing) {
            throw new api_error_1.ApiError('ALREADY_IN_FAMILY', 'Leave your current family first', common_1.HttpStatus.CONFLICT);
        }
        await this.database.db
            .update(schema_1.familyMembers)
            .set({ status: 'accepted', joinedAt: new Date(), updatedAt: new Date() })
            .where((0, drizzle_orm_1.eq)(schema_1.familyMembers.id, memberId));
        return this.getMyFamily(userId);
    }
    async updateSharing(userId, input) {
        const membership = await this.getAcceptedMembership(userId);
        if (!membership) {
            throw new api_error_1.ApiError('NOT_IN_FAMILY', 'You are not in a family yet', common_1.HttpStatus.NOT_FOUND);
        }
        await this.database.db
            .update(schema_1.familyMembers)
            .set({
            ...(input.shareMedicines !== undefined ? { shareMedicines: input.shareMedicines } : {}),
            ...(input.shareActivity !== undefined ? { shareActivity: input.shareActivity } : {}),
            updatedAt: new Date(),
        })
            .where((0, drizzle_orm_1.eq)(schema_1.familyMembers.id, membership.id));
        return this.getMyFamily(userId);
    }
    async removeMember(userId, memberId) {
        const membership = await this.getAcceptedMembership(userId);
        if (!membership) {
            throw new api_error_1.ApiError('NOT_IN_FAMILY', 'You are not in a family yet', common_1.HttpStatus.NOT_FOUND);
        }
        const [target] = await this.database.db
            .select()
            .from(schema_1.familyMembers)
            .where((0, drizzle_orm_1.and)((0, drizzle_orm_1.eq)(schema_1.familyMembers.id, memberId), (0, drizzle_orm_1.eq)(schema_1.familyMembers.familyId, membership.familyId)))
            .limit(1);
        if (!target) {
            throw new api_error_1.ApiError('MEMBER_NOT_FOUND', 'Family member not found', common_1.HttpStatus.NOT_FOUND);
        }
        const isSelf = target.userId === userId;
        if (!isSelf && membership.role !== 'admin') {
            throw new api_error_1.ApiError('FAMILY_ADMIN_REQUIRED', 'Only a family admin can remove other members', common_1.HttpStatus.FORBIDDEN);
        }
        await this.database.db.delete(schema_1.familyMembers).where((0, drizzle_orm_1.eq)(schema_1.familyMembers.id, memberId));
        return this.getMyFamily(userId);
    }
    async getFamilyOverview(userId) {
        const membership = await this.getAcceptedMembership(userId);
        if (!membership) {
            return { today: (0, personal_wellness_domain_1.localDay)(new Date(), personal_wellness_domain_1.APP_TIMEZONE), members: [] };
        }
        const today = (0, personal_wellness_domain_1.localDay)(new Date(), personal_wellness_domain_1.APP_TIMEZONE);
        const accepted = await this.database.db
            .select({
            memberId: schema_1.familyMembers.id,
            userId: schema_1.userAccounts.id,
            fullName: schema_1.userAccounts.fullName,
            username: schema_1.userAccounts.username,
            role: schema_1.familyMembers.role,
            relationLabel: schema_1.familyMembers.relationLabel,
            shareMedicines: schema_1.familyMembers.shareMedicines,
            shareActivity: schema_1.familyMembers.shareActivity,
        })
            .from(schema_1.familyMembers)
            .innerJoin(schema_1.userAccounts, (0, drizzle_orm_1.eq)(schema_1.userAccounts.id, schema_1.familyMembers.userId))
            .where((0, drizzle_orm_1.and)((0, drizzle_orm_1.eq)(schema_1.familyMembers.familyId, membership.familyId), (0, drizzle_orm_1.eq)(schema_1.familyMembers.status, 'accepted')));
        const userIds = accepted.map((m) => m.userId);
        if (!userIds.length)
            return { today, members: [] };
        const settingsRows = await this.database.db
            .select()
            .from(schema_1.personalWellnessSettings)
            .where((0, drizzle_orm_1.inArray)(schema_1.personalWellnessSettings.userId, userIds));
        const doseRows = await this.database.db
            .select()
            .from(schema_1.medicineDoseLogs)
            .where((0, drizzle_orm_1.and)((0, drizzle_orm_1.inArray)(schema_1.medicineDoseLogs.userId, userIds), (0, drizzle_orm_1.eq)(schema_1.medicineDoseLogs.day, today)));
        const waterRows = await this.database.db
            .select()
            .from(schema_1.waterIntakeLogs)
            .where((0, drizzle_orm_1.and)((0, drizzle_orm_1.inArray)(schema_1.waterIntakeLogs.userId, userIds), (0, drizzle_orm_1.eq)(schema_1.waterIntakeLogs.day, today)));
        const settingsMap = new Map(settingsRows.map((s) => [s.userId, s]));
        const members = accepted.map((member) => {
            const settings = settingsMap.get(member.userId);
            const isSelf = member.userId === userId;
            let medicinesSummary = { shared: false, totalDoses: 0, takenDoses: 0, doses: [] };
            if (isSelf || member.shareMedicines) {
                const userDoseLogs = doseRows.filter((d) => d.userId === member.userId);
                const logMap = new Map(userDoseLogs.map((d) => [`${d.medicineId}:${d.time}`, d.status]));
                const doses = [];
                for (const med of settings?.medicines ?? []) {
                    if (!med.enabled)
                        continue;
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
            let activitySummary = {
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
    async getWeeklyDigest(userId) {
        const membership = await this.getAcceptedMembership(userId);
        const today = (0, personal_wellness_domain_1.localDay)(new Date(), personal_wellness_domain_1.APP_TIMEZONE);
        const weekStart = (0, personal_wellness_domain_1.addDays)(today, -6);
        if (!membership) {
            return { weekStart, weekEnd: today, members: [] };
        }
        const accepted = await this.database.db
            .select({
            memberId: schema_1.familyMembers.id,
            userId: schema_1.userAccounts.id,
            fullName: schema_1.userAccounts.fullName,
            username: schema_1.userAccounts.username,
            relationLabel: schema_1.familyMembers.relationLabel,
            shareMedicines: schema_1.familyMembers.shareMedicines,
            shareActivity: schema_1.familyMembers.shareActivity,
        })
            .from(schema_1.familyMembers)
            .innerJoin(schema_1.userAccounts, (0, drizzle_orm_1.eq)(schema_1.userAccounts.id, schema_1.familyMembers.userId))
            .where((0, drizzle_orm_1.and)((0, drizzle_orm_1.eq)(schema_1.familyMembers.familyId, membership.familyId), (0, drizzle_orm_1.eq)(schema_1.familyMembers.status, 'accepted')));
        const userIds = accepted.map((m) => m.userId);
        if (!userIds.length)
            return { weekStart, weekEnd: today, members: [] };
        const settingsRows = await this.database.db
            .select()
            .from(schema_1.personalWellnessSettings)
            .where((0, drizzle_orm_1.inArray)(schema_1.personalWellnessSettings.userId, userIds));
        const doseRows = await this.database.db
            .select()
            .from(schema_1.medicineDoseLogs)
            .where((0, drizzle_orm_1.and)((0, drizzle_orm_1.inArray)(schema_1.medicineDoseLogs.userId, userIds), (0, drizzle_orm_1.gte)(schema_1.medicineDoseLogs.day, weekStart)));
        const waterRows = await this.database.db
            .select()
            .from(schema_1.waterIntakeLogs)
            .where((0, drizzle_orm_1.and)((0, drizzle_orm_1.inArray)(schema_1.waterIntakeLogs.userId, userIds), (0, drizzle_orm_1.gte)(schema_1.waterIntakeLogs.day, weekStart)));
        const settingsMap = new Map(settingsRows.map((s) => [s.userId, s]));
        const members = accepted.map((member) => {
            const settings = settingsMap.get(member.userId);
            const isSelf = member.userId === userId;
            let medicineDigest = { shared: false, takenDoses: 0, scheduledDoses: 0, adherencePercent: null, lowStockMedicines: [] };
            if (isSelf || member.shareMedicines) {
                const enabledMeds = (settings?.medicines ?? []).filter((m) => m.enabled);
                const dailyDoseCount = enabledMeds.reduce((sum, m) => sum + (m.doses?.length ?? 0), 0);
                const scheduledDoses = dailyDoseCount * 7;
                const takenDoses = doseRows.filter((d) => d.userId === member.userId && d.status === 'taken').length;
                const lowStockMedicines = enabledMeds
                    .filter((m) => typeof m.stock === 'number' && m.stock <= (typeof m.lowStockThreshold === 'number' ? m.lowStockThreshold : 5))
                    .map((m) => ({ id: m.id, name: m.name, stock: m.stock }));
                medicineDigest = {
                    shared: true,
                    takenDoses,
                    scheduledDoses,
                    adherencePercent: scheduledDoses > 0 ? Math.min(100, Math.round((takenDoses / scheduledDoses) * 100)) : null,
                    lowStockMedicines,
                };
            }
            let activityDigest = { shared: false, avgDailySteps: null, activeDays: 0, waterGoalDays: 0 };
            if (isSelf || member.shareActivity) {
                const days = (settings?.activityTracking?.days ?? []).filter((d) => d.day >= weekStart);
                const stepDays = days.filter((d) => typeof d.values?.Steps === 'number' && d.values.Steps > 0);
                const totalSteps = stepDays.reduce((sum, d) => sum + (d.values?.Steps ?? 0), 0);
                const waterTarget = settings?.waterPlan?.targetMl ?? 2000;
                const waterByDay = new Map();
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
    async registerPushToken(userId, input) {
        await this.database.db
            .insert(schema_1.userPushTokens)
            .values({
            userId,
            expoPushToken: input.token,
            platform: input.platform ?? 'android',
            updatedAt: new Date(),
        })
            .onConflictDoUpdate({
            target: schema_1.userPushTokens.userId,
            set: {
                expoPushToken: input.token,
                platform: input.platform ?? 'android',
                updatedAt: new Date(),
            },
        });
        return { saved: true };
    }
    async triggerSos(userId, input) {
        const membership = await this.getAcceptedMembership(userId);
        if (!membership) {
            throw new api_error_1.ApiError('NOT_IN_FAMILY', 'Join or create a family first to alert family members', common_1.HttpStatus.NOT_FOUND);
        }
        const [sender] = await this.database.db
            .select()
            .from(schema_1.userAccounts)
            .where((0, drizzle_orm_1.eq)(schema_1.userAccounts.id, userId))
            .limit(1);
        const bloodGroup = typeof sender?.profileSetup?.bloodGroup === 'string' && sender.profileSetup.bloodGroup
            ? sender.profileSetup.bloodGroup
            : null;
        const [created] = await this.database.db
            .insert(schema_1.familySosEvents)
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
            .select({ userId: schema_1.familyMembers.userId })
            .from(schema_1.familyMembers)
            .where((0, drizzle_orm_1.and)((0, drizzle_orm_1.eq)(schema_1.familyMembers.familyId, membership.familyId), (0, drizzle_orm_1.eq)(schema_1.familyMembers.status, 'accepted'), (0, drizzle_orm_1.ne)(schema_1.familyMembers.userId, userId)));
        let notifiedCount = 0;
        const otherIds = otherMembers.map((m) => m.userId);
        if (otherIds.length) {
            const tokens = await this.database.db
                .select()
                .from(schema_1.userPushTokens)
                .where((0, drizzle_orm_1.inArray)(schema_1.userPushTokens.userId, otherIds));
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
                    data: { type: 'family_sos', eventId: created.id },
                }));
                void fetch('https://exp.host/--/api/v2/push/send', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(messages),
                }).catch(() => { });
            }
        }
        return {
            eventId: created.id,
            notifiedCount,
            createdAt: created.createdAt.toISOString(),
        };
    }
    async getRecentSos(userId) {
        const membership = await this.getAcceptedMembership(userId);
        if (!membership)
            return { events: [] };
        const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
        const events = await this.database.db
            .select({
            id: schema_1.familySosEvents.id,
            triggeredByUserId: schema_1.familySosEvents.triggeredByUserId,
            triggeredByName: schema_1.userAccounts.fullName,
            triggeredByUsername: schema_1.userAccounts.username,
            latitude: schema_1.familySosEvents.latitude,
            longitude: schema_1.familySosEvents.longitude,
            bloodGroup: schema_1.familySosEvents.bloodGroup,
            message: schema_1.familySosEvents.message,
            createdAt: schema_1.familySosEvents.createdAt,
        })
            .from(schema_1.familySosEvents)
            .innerJoin(schema_1.userAccounts, (0, drizzle_orm_1.eq)(schema_1.userAccounts.id, schema_1.familySosEvents.triggeredByUserId))
            .where((0, drizzle_orm_1.and)((0, drizzle_orm_1.eq)(schema_1.familySosEvents.familyId, membership.familyId), (0, drizzle_orm_1.gte)(schema_1.familySosEvents.createdAt, since)))
            .orderBy((0, drizzle_orm_1.desc)(schema_1.familySosEvents.createdAt))
            .limit(10);
        return { events };
    }
    async nudgeMember(userId, input) {
        const membership = await this.getAcceptedMembership(userId);
        if (!membership) {
            throw new api_error_1.ApiError('NOT_IN_FAMILY', 'Join or create a family first', common_1.HttpStatus.NOT_FOUND);
        }
        const [targetMember] = await this.database.db
            .select()
            .from(schema_1.familyMembers)
            .where((0, drizzle_orm_1.and)((0, drizzle_orm_1.eq)(schema_1.familyMembers.familyId, membership.familyId), (0, drizzle_orm_1.eq)(schema_1.familyMembers.userId, input.targetUserId), (0, drizzle_orm_1.eq)(schema_1.familyMembers.status, 'accepted')))
            .limit(1);
        if (!targetMember) {
            throw new api_error_1.ApiError('MEMBER_NOT_FOUND', 'Family member not found', common_1.HttpStatus.NOT_FOUND);
        }
        const [sender] = await this.database.db
            .select()
            .from(schema_1.userAccounts)
            .where((0, drizzle_orm_1.eq)(schema_1.userAccounts.id, userId))
            .limit(1);
        const [tokenRow] = await this.database.db
            .select()
            .from(schema_1.userPushTokens)
            .where((0, drizzle_orm_1.eq)(schema_1.userPushTokens.userId, input.targetUserId))
            .limit(1);
        const hasValidToken = tokenRow?.expoPushToken &&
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
            }).catch(() => { });
        }
        return { sent: Boolean(hasValidToken) };
    }
};
exports.FamiliesService = FamiliesService;
exports.FamiliesService = FamiliesService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [database_service_1.DatabaseService])
], FamiliesService);
//# sourceMappingURL=families.service.js.map