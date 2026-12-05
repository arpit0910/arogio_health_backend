ALTER TABLE "user_accounts" ALTER COLUMN "username"
  SET DEFAULT ('arogio_' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 10));
--> statement-breakpoint
DO $$
DECLARE
  account_id uuid;
BEGIN
  FOR account_id IN SELECT id FROM user_accounts WHERE coalesce(btrim(username), '') = '' LOOP
    LOOP
      BEGIN
        UPDATE user_accounts SET username = DEFAULT
          WHERE id = account_id AND coalesce(btrim(username), '') = '';
        EXIT;
      EXCEPTION WHEN unique_violation THEN
        -- The generated name already belongs to another account. Draw again.
      END;
    END LOOP;
  END LOOP;
END $$;
--> statement-breakpoint
ALTER TABLE "user_accounts" ALTER COLUMN "username" SET NOT NULL;
