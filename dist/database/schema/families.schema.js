"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.familySosEvents = exports.userPushTokens = exports.familyMembers = exports.families = void 0;
const drizzle_orm_1 = require("drizzle-orm");
const pg_core_1 = require("drizzle-orm/pg-core");
const user_accounts_schema_1 = require("./user-accounts.schema");
exports.families = (0, pg_core_1.pgTable)('families', {
    id: (0, pg_core_1.uuid)('id').defaultRandom().primaryKey(),
    name: (0, pg_core_1.text)('name').notNull(),
    inviteCode: (0, pg_core_1.text)('invite_code')
        .notNull()
        .default((0, drizzle_orm_1.sql) `upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8))`),
    createdByUserId: (0, pg_core_1.uuid)('created_by_user_id')
        .notNull()
        .references(() => user_accounts_schema_1.userAccounts.id, { onDelete: 'cascade' }),
    createdAt: (0, pg_core_1.timestamp)('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: (0, pg_core_1.timestamp)('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
    (0, pg_core_1.uniqueIndex)('families_invite_code_unique').on(table.inviteCode),
    (0, pg_core_1.index)('families_created_by_idx').on(table.createdByUserId),
]);
exports.familyMembers = (0, pg_core_1.pgTable)('family_members', {
    id: (0, pg_core_1.uuid)('id').defaultRandom().primaryKey(),
    familyId: (0, pg_core_1.uuid)('family_id')
        .notNull()
        .references(() => exports.families.id, { onDelete: 'cascade' }),
    userId: (0, pg_core_1.uuid)('user_id')
        .notNull()
        .references(() => user_accounts_schema_1.userAccounts.id, { onDelete: 'cascade' }),
    role: (0, pg_core_1.text)('role').$type().notNull().default('member'),
    status: (0, pg_core_1.text)('status').$type().notNull().default('pending'),
    relationLabel: (0, pg_core_1.text)('relation_label'),
    shareMedicines: (0, pg_core_1.boolean)('share_medicines').notNull().default(true),
    shareActivity: (0, pg_core_1.boolean)('share_activity').notNull().default(true),
    invitedByUserId: (0, pg_core_1.uuid)('invited_by_user_id')
        .notNull()
        .references(() => user_accounts_schema_1.userAccounts.id, { onDelete: 'cascade' }),
    joinedAt: (0, pg_core_1.timestamp)('joined_at', { withTimezone: true }),
    createdAt: (0, pg_core_1.timestamp)('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: (0, pg_core_1.timestamp)('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
    (0, pg_core_1.uniqueIndex)('family_members_family_user_unique').on(table.familyId, table.userId),
    (0, pg_core_1.index)('family_members_user_idx').on(table.userId),
    (0, pg_core_1.check)('family_members_role_values', (0, drizzle_orm_1.sql) `${table.role} in ('admin', 'member')`),
    (0, pg_core_1.check)('family_members_status_values', (0, drizzle_orm_1.sql) `${table.status} in ('pending', 'accepted')`),
]);
exports.userPushTokens = (0, pg_core_1.pgTable)('user_push_tokens', {
    userId: (0, pg_core_1.uuid)('user_id')
        .primaryKey()
        .references(() => user_accounts_schema_1.userAccounts.id, { onDelete: 'cascade' }),
    expoPushToken: (0, pg_core_1.text)('expo_push_token').notNull(),
    platform: (0, pg_core_1.text)('platform').notNull().default('android'),
    updatedAt: (0, pg_core_1.timestamp)('updated_at', { withTimezone: true }).notNull().defaultNow(),
});
exports.familySosEvents = (0, pg_core_1.pgTable)('family_sos_events', {
    id: (0, pg_core_1.uuid)('id').defaultRandom().primaryKey(),
    familyId: (0, pg_core_1.uuid)('family_id')
        .notNull()
        .references(() => exports.families.id, { onDelete: 'cascade' }),
    triggeredByUserId: (0, pg_core_1.uuid)('triggered_by_user_id')
        .notNull()
        .references(() => user_accounts_schema_1.userAccounts.id, { onDelete: 'cascade' }),
    latitude: (0, pg_core_1.real)('latitude'),
    longitude: (0, pg_core_1.real)('longitude'),
    bloodGroup: (0, pg_core_1.text)('blood_group'),
    message: (0, pg_core_1.text)('message'),
    createdAt: (0, pg_core_1.timestamp)('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => [(0, pg_core_1.index)('family_sos_events_family_created_idx').on(table.familyId, table.createdAt)]);
//# sourceMappingURL=families.schema.js.map