CREATE TABLE IF NOT EXISTS "user_push_tokens" (
  "user_id" uuid PRIMARY KEY NOT NULL REFERENCES "user_accounts"("id") ON DELETE cascade,
  "expo_push_token" text NOT NULL,
  "platform" text DEFAULT 'android' NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "family_sos_events" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "family_id" uuid NOT NULL REFERENCES "families"("id") ON DELETE cascade,
  "triggered_by_user_id" uuid NOT NULL REFERENCES "user_accounts"("id") ON DELETE cascade,
  "latitude" real,
  "longitude" real,
  "blood_group" text,
  "message" text,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "family_sos_events_family_created_idx" ON "family_sos_events" ("family_id", "created_at");
