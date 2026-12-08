/**
 * Central input validation. Every value that arrives from a client (JSON body, query
 * string, path parameter) is parsed here BEFORE it is used. Database access is also
 * parameterized (Drizzle), so validation is the first of two layers against injection.
 */

import { isStrongPassword } from "./validation.ts";
import { RECIPE_CATEGORIES, RECIPE_DIFFICULTIES } from "../src/lib/types.ts";

export type Result<T> = { ok: true; value: T } | { ok: false; error: string };

const ok = <T>(value: T): Result<T> => ({ ok: true, value });
const fail = (error: string): Result<never> => ({ ok: false, error });

export const RESTRICTION_OPTIONS = [
  "vegetarian",
  "vegan",
  "gluten free",
  "dairy free",
  "halal",
  "peanut",
  "tree nut",
  "egg",
  "shellfish",
  "soy",
  "fish",
] as const;

export const LIMITS = {
  email: 254,
  passwordMin: 8,
  passwordMax: 128,
  profileText: 500,
  pantryItems: 100,
  pantryItemLength: 100,
  excludeItems: 100,
  searchText: 100,
  filterText: 60,
  budgetMax: 10_000,
  searchLimitMax: 50,
  searchOffsetMax: 10_000,
  displayName: 40,
  recipeTitle: 120,
  recipeCuisine: 60,
  recipeLines: 40,
  ingredientLine: 200,
  instructionLine: 500,
  recipeTags: 10,
  recipeTag: 30,
  recipeMinutes: 1440,
  recipeServings: 24,
  postBody: 1000,
} as const;

/** True when the text contains control characters (NUL, escape, ...); tab and line breaks are allowed. */
export function hasControlChars(text: string): boolean {
  for (const ch of text) {
    const code = ch.codePointAt(0) ?? 0;
    if ((code < 32 && code !== 9 && code !== 10 && code !== 13) || code === 127) return true;
  }
  return false;
}

export function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function parseEmail(value: unknown): Result<string> {
  if (typeof value !== "string") return fail("Email must be text.");
  const email = value.trim().toLowerCase();
  if (email.length === 0 || email.length > LIMITS.email || hasControlChars(email)) {
    return fail("Enter a valid email address.");
  }
  if (!EMAIL_RE.test(email)) return fail("Enter a valid email address.");
  return ok(email);
}

export function parseNewPassword(value: unknown): Result<string> {
  if (typeof value !== "string") return fail("Password must be text.");
  if (value.length < LIMITS.passwordMin || value.length > LIMITS.passwordMax) {
    return fail(`Password must be ${LIMITS.passwordMin}-${LIMITS.passwordMax} characters long.`);
  }
  // Rule written by Guna (server/validation.ts): upper, lower, number and symbol.
  if (!isStrongPassword(value)) {
    return fail("Password must include uppercase, lowercase, a number, and a symbol.");
  }
  return ok(value);
}

export function parseRegistration(body: unknown): Result<{ email: string; password: string }> {
  if (!isPlainObject(body)) return fail("Send a JSON object with email and password.");
  const email = parseEmail(body["email"]);
  if (!email.ok) return email;
  const password = parseNewPassword(body["password"]);
  if (!password.ok) return password;
  return ok({ email: email.value, password: password.value });
}

/** Login is lenient on password rules (old accounts) but still type- and length-checked. */
export function parseLogin(body: unknown): Result<{ email: string; password: string }> {
  if (!isPlainObject(body)) return fail("Send a JSON object with email and password.");
  const email = parseEmail(body["email"]);
  if (!email.ok) return email;
  const password = body["password"];
  if (typeof password !== "string" || password.length === 0) return fail("Password is required.");
  if (password.length > LIMITS.passwordMax) return fail("Wrong email or password.");
  return ok({ email: email.value, password });
}

const DISPLAY_NAME_RE = /^[\p{L}\p{N}][\p{L}\p{N} ._'-]*$/u;

function optionalText(value: unknown, label: string, max: number): Result<string | null> {
  if (value === undefined || value === null) return ok(null);
  if (typeof value !== "string") return fail(`${label} must be text.`);
  const text = value.trim();
  if (text.length === 0) return ok(null);
  if (text.length > max) return fail(`${label} must be at most ${max} characters.`);
  if (hasControlChars(text)) return fail(`${label} contains invalid characters.`);
  return ok(text);
}

export interface ProfileInput {
  /** Public name for shared recipes and posts; null shows "A Thyme cook". */
  displayName: string | null;
  restrictions: string[];
  alsoAvoid: string | null;
  likes: string | null;
  dislikes: string | null;
  cuisines: string | null;
  /** Dollars as a 2-decimal string for the numeric column, or null. */
  budget: string | null;
}

export function parseProfile(body: unknown): Result<ProfileInput> {
  if (!isPlainObject(body)) return fail("Invalid profile settings.");

  const restrictionsRaw = body["restrictions"];
  if (!Array.isArray(restrictionsRaw) || restrictionsRaw.length > RESTRICTION_OPTIONS.length) {
    return fail("Invalid restrictions.");
  }
  const allowed: readonly string[] = RESTRICTION_OPTIONS;
  const restrictions: string[] = [];
  for (const item of restrictionsRaw) {
    if (typeof item !== "string" || !allowed.includes(item)) return fail("Invalid restrictions.");
    if (!restrictions.includes(item)) restrictions.push(item);
  }

  const fields = {
    alsoAvoid: optionalText(body["also_avoid"], "Also avoid", LIMITS.profileText),
    likes: optionalText(body["likes"], "Likes", LIMITS.profileText),
    dislikes: optionalText(body["dislikes"], "Dislikes", LIMITS.profileText),
    cuisines: optionalText(body["cuisines"], "Cuisines", LIMITS.profileText),
  };
  for (const field of Object.values(fields)) if (!field.ok) return field;

  const displayName = optionalText(body["display_name"], "Display name", LIMITS.displayName);
  if (!displayName.ok) return displayName;
  if (displayName.value !== null && !DISPLAY_NAME_RE.test(displayName.value)) {
    return fail("Display name may use letters, numbers, spaces, and . _ ' - only.");
  }

  let budget: string | null = null;
  const budgetRaw = body["budget"];
  if (budgetRaw !== undefined && budgetRaw !== null && budgetRaw !== "") {
    const number =
      typeof budgetRaw === "number"
        ? budgetRaw
        : typeof budgetRaw === "string" && /^\d{1,6}(\.\d{1,2})?$/.test(budgetRaw.trim())
          ? Number(budgetRaw)
          : Number.NaN;
    if (!Number.isFinite(number) || number < 0 || number > LIMITS.budgetMax) {
      return fail(`Budget must be between 0 and ${LIMITS.budgetMax}.`);
    }
    budget = (Math.round(number * 100) / 100).toFixed(2);
  }

  // The `ok` checks above guarantee these are all ok results.
  const value = (r: Result<string | null>): string | null => (r.ok ? r.value : null);
  return ok({
    displayName: displayName.value,
    restrictions,
    alsoAvoid: value(fields.alsoAvoid),
    likes: value(fields.likes),
    dislikes: value(fields.dislikes),
    cuisines: value(fields.cuisines),
    budget,
  });
}

export function parseRecipeRequest(body: unknown): Result<{ pantry: string[]; servings: number }> {
  if (!isPlainObject(body)) return fail("Invalid pantry or serving size.");
  const pantryRaw = body["pantry"];
  if (!Array.isArray(pantryRaw) || pantryRaw.length > LIMITS.pantryItems) {
    return fail("Invalid pantry or serving size.");
  }
  const pantry: string[] = [];
  for (const item of pantryRaw) {
    if (typeof item !== "string") return fail("Invalid pantry or serving size.");
    const text = item.trim();
    if (text.length === 0 || text.length > LIMITS.pantryItemLength || hasControlChars(text)) {
      return fail("Invalid pantry or serving size.");
    }
    pantry.push(text);
  }
  const servingsRaw = body["servings"];
  const servings = typeof servingsRaw === "string" ? Number(servingsRaw) : servingsRaw;
  if (
    typeof servings !== "number" ||
    !Number.isInteger(servings) ||
    servings < 1 ||
    servings > 12
  ) {
    return fail("Invalid pantry or serving size.");
  }
  return ok({ pantry, servings });
}

/** Optional single query-string value (a repeated ?q=a&q=b or ?q[x]=y is rejected). */
export function parseQueryText(value: unknown, label: string, max: number): Result<string> {
  if (value === undefined) return ok("");
  if (typeof value !== "string") return fail(`${label} must be a single text value.`);
  const text = value.trim();
  if (text.length > max) return fail(`${label} must be at most ${max} characters.`);
  if (hasControlChars(text)) return fail(`${label} contains invalid characters.`);
  return ok(text);
}

export function parseExcludeList(value: unknown): Result<string[]> {
  const text = parseQueryText(value, "exclude", LIMITS.excludeItems * LIMITS.searchText);
  if (!text.ok) return text;
  if (!text.value) return ok([]);
  const items = text.value
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
  if (items.length > LIMITS.excludeItems || items.some((i) => i.length > LIMITS.searchText)) {
    return fail("Too many excluded ingredients.");
  }
  return ok(items);
}

export function parseIntParam(
  value: unknown,
  label: string,
  { min, max, fallback }: { min: number; max: number; fallback: number },
): Result<number> {
  if (value === undefined) return ok(fallback);
  if (typeof value !== "string" || !/^\d{1,9}$/.test(value))
    return fail(`${label} must be a number.`);
  const number = Number(value);
  if (number < min || number > max) return fail(`${label} must be between ${min} and ${max}.`);
  return ok(number);
}

// ---- community: shared recipes and "I made this" posts ------------------------------------------

export interface RecipeSubmission {
  title: string;
  category: string;
  cuisine: string;
  prepTimeMinutes: number;
  cookTimeMinutes: number;
  servings: number;
  difficulty: string;
  ingredients: string[];
  instructions: string[];
  tags: string[];
}

function requiredText(value: unknown, label: string, min: number, max: number): Result<string> {
  if (typeof value !== "string") return fail(`${label} is required.`);
  const text = value.trim().replace(/\s+/g, " ");
  if (text.length < min) return fail(`${label} must be at least ${min} characters.`);
  if (text.length > max) return fail(`${label} must be at most ${max} characters.`);
  if (hasControlChars(text)) return fail(`${label} contains invalid characters.`);
  return ok(text);
}

function wholeNumber(value: unknown, label: string, min: number, max: number): Result<number> {
  const n = typeof value === "string" && /^\d{1,5}$/.test(value.trim()) ? Number(value) : value;
  if (typeof n !== "number" || !Number.isInteger(n) || n < min || n > max) {
    return fail(`${label} must be a whole number from ${min} to ${max}.`);
  }
  return ok(n);
}

function textLines(
  value: unknown,
  label: string,
  { minLength, maxLength }: { minLength: number; maxLength: number },
): Result<string[]> {
  if (!Array.isArray(value)) return fail(`${label} must be a list.`);
  const lines: string[] = [];
  for (const item of value) {
    if (typeof item !== "string") return fail(`${label} must be a list of text.`);
    const line = item.trim().replace(/\s+/g, " ");
    if (!line) continue; // blank lines from the form are ignored
    if (line.length < minLength || line.length > maxLength) {
      return fail(
        `Each line in ${label.toLowerCase()} must be ${minLength}-${maxLength} characters.`,
      );
    }
    if (hasControlChars(line)) return fail(`${label} contains invalid characters.`);
    lines.push(line);
  }
  if (lines.length === 0) return fail(`Add at least one line to ${label.toLowerCase()}.`);
  if (lines.length > LIMITS.recipeLines) {
    return fail(`${label} can have at most ${LIMITS.recipeLines} lines.`);
  }
  return ok(lines);
}

export function parseRecipeSubmission(body: unknown): Result<RecipeSubmission> {
  if (!isPlainObject(body)) return fail("Send the recipe as a JSON object.");

  const title = requiredText(body["title"], "Title", 3, LIMITS.recipeTitle);
  if (!title.ok) return title;

  const categories: readonly string[] = RECIPE_CATEGORIES;
  const category = body["category"];
  if (typeof category !== "string" || !categories.includes(category)) {
    return fail("Choose one of the listed categories.");
  }
  const difficulties: readonly string[] = RECIPE_DIFFICULTIES;
  const difficulty = body["difficulty"];
  if (typeof difficulty !== "string" || !difficulties.includes(difficulty)) {
    return fail("Difficulty must be Easy, Medium or Hard.");
  }

  const cuisine = requiredText(body["cuisine"], "Cuisine", 2, LIMITS.recipeCuisine);
  if (!cuisine.ok) return cuisine;
  if (!/^[\p{L} &'-]+$/u.test(cuisine.value)) {
    return fail("Cuisine may use letters, spaces, and & ' - only.");
  }

  const prep = wholeNumber(body["prep_time_minutes"], "Prep time", 0, LIMITS.recipeMinutes);
  if (!prep.ok) return prep;
  const cook = wholeNumber(body["cook_time_minutes"], "Cook time", 0, LIMITS.recipeMinutes);
  if (!cook.ok) return cook;
  const servings = wholeNumber(body["servings"], "Servings", 1, LIMITS.recipeServings);
  if (!servings.ok) return servings;

  const ingredients = textLines(body["ingredients"], "Ingredients", {
    minLength: 2,
    maxLength: LIMITS.ingredientLine,
  });
  if (!ingredients.ok) return ingredients;
  const instructions = textLines(body["instructions"], "Instructions", {
    minLength: 3,
    maxLength: LIMITS.instructionLine,
  });
  if (!instructions.ok) return instructions;

  const tagsRaw = body["tags"] ?? [];
  if (!Array.isArray(tagsRaw) || tagsRaw.length > LIMITS.recipeTags) {
    return fail(`Use at most ${LIMITS.recipeTags} tags.`);
  }
  const tags: string[] = [];
  for (const raw of tagsRaw) {
    if (typeof raw !== "string") return fail("Tags must be text.");
    const tag = raw.trim().toLowerCase().replace(/\s+/g, " ");
    if (!tag) continue;
    if (tag.length > LIMITS.recipeTag || !/^[a-z0-9][a-z0-9 -]*$/.test(tag)) {
      return fail(`Tags use letters, numbers, spaces and hyphens (max ${LIMITS.recipeTag}).`);
    }
    if (!tags.includes(tag)) tags.push(tag);
  }

  return ok({
    title: title.value,
    category,
    cuisine: cuisine.value,
    prepTimeMinutes: prep.value,
    cookTimeMinutes: cook.value,
    servings: servings.value,
    difficulty,
    ingredients: ingredients.value,
    instructions: instructions.value,
    tags,
  });
}

export interface PostInput {
  body: string;
  rating: number | null;
}

export function parsePost(body: unknown): Result<PostInput> {
  if (!isPlainObject(body)) return fail("Send the post as a JSON object.");
  const raw = body["body"];
  if (typeof raw !== "string") return fail("Write a few words about how it went.");
  const text = raw.trim();
  if (text.length < 1 || text.length > LIMITS.postBody) {
    return fail(`Posts must be 1-${LIMITS.postBody} characters.`);
  }
  if (hasControlChars(text)) return fail("Post contains invalid characters.");

  const ratingRaw = body["rating"];
  let rating: number | null = null;
  if (ratingRaw !== undefined && ratingRaw !== null && ratingRaw !== "") {
    const r = wholeNumber(ratingRaw, "Rating", 1, 5);
    if (!r.ok) return r;
    rating = r.value;
  }
  return ok({ body: text, rating });
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function parseUuid(value: unknown, label: string): Result<string> {
  if (typeof value !== "string" || !UUID_RE.test(value)) return fail(`${label} is not valid.`);
  return ok(value.toLowerCase());
}

// ---- multi-factor authentication ----------------------------------------------------------------

/** A 6-digit authenticator code, or a one-time recovery code like "k7m2-x9qp". */
export type MfaCode = { kind: "totp"; code: string } | { kind: "recovery"; code: string };

export function parseMfaCode(value: unknown): Result<MfaCode> {
  if (typeof value !== "string") return fail("Enter the 6-digit code from your authenticator app.");
  const compact = value.replace(/[\s-]/g, "").toLowerCase();
  if (/^\d{6}$/.test(compact)) return ok({ kind: "totp", code: compact });
  if (/^[a-z0-9]{8}$/.test(compact)) return ok({ kind: "recovery", code: compact });
  return fail("Enter the 6-digit code from your authenticator app, or a recovery code.");
}

export function parseMfaCodeBody(body: unknown): Result<MfaCode> {
  if (!isPlainObject(body)) return fail("Send a JSON object with a code.");
  return parseMfaCode(body["code"]);
}

/** Turning MFA off needs the password AND a current code, so a stolen session alone cannot. */
export function parseMfaDisable(body: unknown): Result<{ password: string; code: MfaCode }> {
  if (!isPlainObject(body)) return fail("Send a JSON object with password and code.");
  const password = body["password"];
  if (typeof password !== "string" || password.length === 0 || password.length > 256) {
    return fail("Enter your password.");
  }
  const code = parseMfaCode(body["code"]);
  if (!code.ok) return code;
  return ok({ password, code: code.value });
}
