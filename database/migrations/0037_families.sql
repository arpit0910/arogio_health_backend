CREATE TABLE IF NOT EXISTS "families" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "name" text NOT NULL,
  "invite_code" text DEFAULT upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8)) NOT NULL,
  "created_by_user_id" uuid NOT NULL REFERENCES "user_accounts"("id") ON DELETE cascade,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "families_invite_code_unique" ON "families" ("invite_code");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "families_created_by_idx" ON "families" ("created_by_user_id");
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "family_members" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "family_id" uuid NOT NULL REFERENCES "families"("id") ON DELETE cascade,
  "user_id" uuid NOT NULL REFERENCES "user_accounts"("id") ON DELETE cascade,
  "role" text DEFAULT 'member' NOT NULL,
  "status" text DEFAULT 'pending' NOT NULL,
  "relation_label" text,
  "share_medicines" boolean DEFAULT true NOT NULL,
  "share_activity" boolean DEFAULT true NOT NULL,
  "invited_by_user_id" uuid NOT NULL REFERENCES "user_accounts"("id") ON DELETE cascade,
  "joined_at" timestamp with time zone,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "family_members_role_values" CHECK ("role" in ('admin', 'member')),
  CONSTRAINT "family_members_status_values" CHECK ("status" in ('pending', 'accepted'))
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "family_members_family_user_unique" ON "family_members" ("family_id", "user_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "family_members_user_idx" ON "family_members" ("user_id");
