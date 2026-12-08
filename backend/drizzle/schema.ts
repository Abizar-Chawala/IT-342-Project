import { sql } from "drizzle-orm";
import {
  index,
  integer,
  numeric,
  pgSequence,
  pgTable,
  primaryKey,
  smallint,
  text,
  timestamp,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";

export const users = pgTable("users", {
  id: uuid("id").defaultRandom().primaryKey(),
  email: varchar("email", { length: 320 }).notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  /** Authenticator-app (TOTP) secret, AES-256-GCM encrypted when MFA_ENCRYPTION_KEY is set. */
  totpSecret: text("totp_secret"),
  /** Set once the user proves the authenticator works; NULL means MFA is off. */
  totpEnabledAt: timestamp("totp_enabled_at", { withTimezone: true }),
  /** Last 30-second time step accepted, so a code can never be used twice. */
  totpLastStep: integer("totp_last_step"),
});

/**
 * Half-finished sign-ins: the password was right, the authenticator code is still owed.
 * The browser holds the random token in a short-lived HttpOnly cookie; only its hash is stored.
 */
export const mfaChallenges = pgTable(
  "mfa_challenges",
  {
    tokenHash: varchar("token_hash", { length: 64 }).primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    attempts: smallint("attempts").notNull().default(0),
  },
  (table) => [index("mfa_challenges_expires_at_idx").on(table.expiresAt)],
);

/** One-time backup codes for a lost phone (SHA-256 hashes; the codes are shown once). */
export const mfaRecoveryCodes = pgTable(
  "mfa_recovery_codes",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    codeHash: varchar("code_hash", { length: 64 }).notNull(),
    usedAt: timestamp("used_at", { withTimezone: true }),
  },
  (table) => [primaryKey({ columns: [table.userId, table.codeHash] })],
);

export const profiles = pgTable("profiles", {
  userId: uuid("user_id")
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  /** Public name shown on shared recipes and "I made this" posts (never the email). */
  displayName: varchar("display_name", { length: 40 }),
  restrictions: text("restrictions").array().notNull().default([]),
  alsoAvoid: text("also_avoid"),
  likes: text("likes"),
  dislikes: text("dislikes"),
  cuisines: text("cuisines"),
  budget: numeric("budget", { precision: 10, scale: 2 }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const sessions = pgTable(
  "sessions",
  {
    tokenHash: varchar("token_hash", { length: 64 }).primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  },
  (table) => [
    index("sessions_user_id_idx").on(table.userId),
    index("sessions_expires_at_idx").on(table.expiresAt),
  ],
);

/** Ingredient catalog: canonical names, aliases and estimated price per serving. */
export const ingredients = pgTable("ingredients", {
  name: varchar("name", { length: 120 }).primaryKey(),
  aliases: text("aliases").array().notNull().default([]),
  category: varchar("category", { length: 60 }).notNull(),
  estPrice: numeric("est_price", { precision: 8, scale: 2 }).notNull().default("0"),
});

/**
 * Ids for user-submitted recipes. The seeded catalog uses ids 1-100 (set explicitly by
 * `npm run db:seed`), so community recipes start far above it and the two never collide.
 */
export const userRecipeIdSeq = pgSequence("recipes_user_id_seq", { startWith: 100001 });

/**
 * Recipe catalog searched by /api/recipes/search and matched against the pantry.
 * author_id is NULL for the seeded catalog and set for recipes shared by users.
 */
export const recipes = pgTable(
  "recipes",
  {
    id: integer("id")
      .primaryKey()
      .default(sql`nextval('recipes_user_id_seq')`),
    title: varchar("title", { length: 200 }).notNull(),
    category: varchar("category", { length: 80 }).notNull(),
    cuisine: varchar("cuisine", { length: 80 }).notNull(),
    prepTimeMinutes: integer("prep_time_minutes").notNull(),
    cookTimeMinutes: integer("cook_time_minutes").notNull(),
    servings: integer("servings").notNull(),
    difficulty: varchar("difficulty", { length: 20 }).notNull(),
    ingredients: text("ingredients").array().notNull(),
    instructions: text("instructions").array().notNull(),
    tags: text("tags").array().notNull().default([]),
    authorId: uuid("author_id").references(() => users.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("recipes_author_id_idx").on(table.authorId)],
);

/** Recipes a user bookmarked ("My Kitchen"). */
export const savedRecipes = pgTable(
  "saved_recipes",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    recipeId: integer("recipe_id")
      .notNull()
      .references(() => recipes.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [primaryKey({ columns: [table.userId, table.recipeId] })],
);

/** "I made this" posts: the social feed of recipes cooked using the site. */
export const recipePosts = pgTable(
  "recipe_posts",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    recipeId: integer("recipe_id")
      .notNull()
      .references(() => recipes.id, { onDelete: "cascade" }),
    body: text("body").notNull(),
    rating: smallint("rating"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("recipe_posts_recipe_id_idx").on(table.recipeId),
    index("recipe_posts_created_at_idx").on(table.createdAt),
  ],
);
