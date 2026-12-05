import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  index,
  pgTable,
  real,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { userAccounts } from './user-accounts.schema';

export const families = pgTable(
  'families',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    name: text('name').notNull(),
    inviteCode: text('invite_code')
      .notNull()
      .default(sql`upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8))`),
    createdByUserId: uuid('created_by_user_id')
      .notNull()
      .references(() => userAccounts.id, { onDelete: 'cascade' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('families_invite_code_unique').on(table.inviteCode),
    index('families_created_by_idx').on(table.createdByUserId),
  ],
);

export const familyMembers = pgTable(
  'family_members',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    familyId: uuid('family_id')
      .notNull()
      .references(() => families.id, { onDelete: 'cascade' }),
    userId: uuid('user_id')
      .notNull()
      .references(() => userAccounts.id, { onDelete: 'cascade' }),
    role: text('role').$type<'admin' | 'member'>().notNull().default('member'),
    status: text('status').$type<'pending' | 'accepted'>().notNull().default('pending'),
    relationLabel: text('relation_label'),
    shareMedicines: boolean('share_medicines').notNull().default(true),
    shareActivity: boolean('share_activity').notNull().default(true),
    invitedByUserId: uuid('invited_by_user_id')
      .notNull()
      .references(() => userAccounts.id, { onDelete: 'cascade' }),
    joinedAt: timestamp('joined_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('family_members_family_user_unique').on(table.familyId, table.userId),
    index('family_members_user_idx').on(table.userId),
    check('family_members_role_values', sql`${table.role} in ('admin', 'member')`),
    check('family_members_status_values', sql`${table.status} in ('pending', 'accepted')`),
  ],
);

export const userPushTokens = pgTable('user_push_tokens', {
  userId: uuid('user_id')
    .primaryKey()
    .references(() => userAccounts.id, { onDelete: 'cascade' }),
  expoPushToken: text('expo_push_token').notNull(),
  platform: text('platform').notNull().default('android'),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

export const familySosEvents = pgTable(
  'family_sos_events',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    familyId: uuid('family_id')
      .notNull()
      .references(() => families.id, { onDelete: 'cascade' }),
    triggeredByUserId: uuid('triggered_by_user_id')
      .notNull()
      .references(() => userAccounts.id, { onDelete: 'cascade' }),
    latitude: real('latitude'),
    longitude: real('longitude'),
    bloodGroup: text('blood_group'),
    message: text('message'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index('family_sos_events_family_created_idx').on(table.familyId, table.createdAt)],
);

export type Family = typeof families.$inferSelect;
export type FamilyMember = typeof familyMembers.$inferSelect;
export type FamilySosEvent = typeof familySosEvents.$inferSelect;
