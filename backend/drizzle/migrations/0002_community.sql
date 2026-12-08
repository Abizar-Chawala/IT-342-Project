-- Milestone 3: saved recipes, user-submitted recipes and "I made this" posts.
-- Safe to run more than once. Apply with:
--   psql "host=<rds-endpoint> dbname=thyme user=<master-user> sslmode=require" -f drizzle/migrations/0002_community.sql
-- (or let `npm run db:push` apply drizzle/schema.ts).

ALTER TABLE "profiles" ADD COLUMN IF NOT EXISTS "display_name" varchar(40);

CREATE SEQUENCE IF NOT EXISTS "recipes_user_id_seq" START WITH 100001;
ALTER TABLE "recipes" ALTER COLUMN "id" SET DEFAULT nextval('recipes_user_id_seq');
ALTER TABLE "recipes" ADD COLUMN IF NOT EXISTS "author_id" uuid REFERENCES "users"("id") ON DELETE CASCADE;
ALTER TABLE "recipes" ADD COLUMN IF NOT EXISTS "created_at" timestamptz DEFAULT now() NOT NULL;
CREATE INDEX IF NOT EXISTS "recipes_author_id_idx" ON "recipes" ("author_id");

CREATE TABLE IF NOT EXISTS "saved_recipes" (
  "user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "recipe_id" integer NOT NULL REFERENCES "recipes"("id") ON DELETE CASCADE,
  "created_at" timestamptz DEFAULT now() NOT NULL,
  PRIMARY KEY ("user_id", "recipe_id")
);

CREATE TABLE IF NOT EXISTS "recipe_posts" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "recipe_id" integer NOT NULL REFERENCES "recipes"("id") ON DELETE CASCADE,
  "body" text NOT NULL,
  "rating" smallint,
  "created_at" timestamptz DEFAULT now() NOT NULL
);
CREATE INDEX IF NOT EXISTS "recipe_posts_recipe_id_idx" ON "recipe_posts" ("recipe_id");
CREATE INDEX IF NOT EXISTS "recipe_posts_created_at_idx" ON "recipe_posts" ("created_at");
