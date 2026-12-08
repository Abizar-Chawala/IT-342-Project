-- Milestone 3: multi-factor authentication (authenticator-app TOTP codes + recovery codes).
-- Safe to run more than once. Apply with:
--   psql "host=<rds-endpoint> dbname=thyme user=<master-user> sslmode=require" -f drizzle/migrations/0003_mfa.sql

ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "totp_secret" text;
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "totp_enabled_at" timestamptz;
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "totp_last_step" integer;

CREATE TABLE IF NOT EXISTS "mfa_challenges" (
  "token_hash" varchar(64) PRIMARY KEY NOT NULL,
  "user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "expires_at" timestamptz NOT NULL,
  "attempts" smallint DEFAULT 0 NOT NULL
);
CREATE INDEX IF NOT EXISTS "mfa_challenges_expires_at_idx" ON "mfa_challenges" ("expires_at");

CREATE TABLE IF NOT EXISTS "mfa_recovery_codes" (
  "user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "code_hash" varchar(64) NOT NULL,
  "used_at" timestamptz,
  PRIMARY KEY ("user_id", "code_hash")
);
