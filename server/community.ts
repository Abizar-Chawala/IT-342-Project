import { and, eq, isNotNull, sql } from "drizzle-orm";
import { getDb } from "./db.ts";
import { recipePosts, recipes, savedRecipes } from "../drizzle/schema.ts";
import { clearCatalogCache, RECIPE_FROM, SUMMARY_COLUMNS } from "./catalog.ts";
import type { RecipePost, RecipeSummary } from "../src/lib/types.ts";
import type { PostInput, RecipeSubmission } from "./validate.ts";

/**
 * Database access for the community features: saved recipes ("My Kitchen"), recipes shared
 * by users, and "I made this" posts. Every user value is a bound parameter (Drizzle), and
 * every delete is scoped to the signed-in user's own rows, so one account can never remove
 * another account's content.
 */

export async function recipeExists(id: number): Promise<boolean> {
  const [row] = await getDb()
    .select({ id: recipes.id })
    .from(recipes)
    .where(eq(recipes.id, id))
    .limit(1);
  return Boolean(row);
}

// ---- shared recipes ----------------------------------------------------------------------------

export async function createRecipe(userId: string, input: RecipeSubmission): Promise<number> {
  const [row] = await getDb()
    .insert(recipes)
    .values({
      title: input.title,
      category: input.category,
      cuisine: input.cuisine,
      prepTimeMinutes: input.prepTimeMinutes,
      cookTimeMinutes: input.cookTimeMinutes,
      servings: input.servings,
      difficulty: input.difficulty,
      ingredients: input.ingredients,
      instructions: input.instructions,
      tags: input.tags,
      authorId: userId,
    })
    .returning({ id: recipes.id });
  clearCatalogCache(); // the pantry matcher should see the new recipe straight away
  return row!.id;
}

/** Deletes a recipe only if this user shared it. The built-in catalog (author NULL) is never touched. */
export async function deleteOwnRecipe(userId: string, id: number): Promise<boolean> {
  const removed = await getDb()
    .delete(recipes)
    .where(and(eq(recipes.id, id), eq(recipes.authorId, userId), isNotNull(recipes.authorId)))
    .returning({ id: recipes.id });
  if (removed.length > 0) clearCatalogCache();
  return removed.length > 0;
}

export async function listUserRecipes(userId: string): Promise<RecipeSummary[]> {
  return (await getDb().execute(sql`
    SELECT ${SUMMARY_COLUMNS} FROM ${RECIPE_FROM}
    WHERE r.author_id = ${userId}
    ORDER BY r.created_at DESC
  `)) as unknown as RecipeSummary[];
}

export async function listCommunityRecipes(limit: number): Promise<RecipeSummary[]> {
  return (await getDb().execute(sql`
    SELECT ${SUMMARY_COLUMNS} FROM ${RECIPE_FROM}
    WHERE r.author_id IS NOT NULL
    ORDER BY r.created_at DESC
    LIMIT ${limit}
  `)) as unknown as RecipeSummary[];
}

// ---- saved recipes -----------------------------------------------------------------------------

export async function listSaved(userId: string): Promise<RecipeSummary[]> {
  return (await getDb().execute(sql`
    SELECT ${SUMMARY_COLUMNS} FROM ${RECIPE_FROM}
    JOIN saved_recipes s ON s.recipe_id = r.id
    WHERE s.user_id = ${userId}
    ORDER BY s.created_at DESC
  `)) as unknown as RecipeSummary[];
}

export async function saveRecipe(userId: string, recipeId: number): Promise<void> {
  await getDb().insert(savedRecipes).values({ userId, recipeId }).onConflictDoNothing();
}

export async function unsaveRecipe(userId: string, recipeId: number): Promise<void> {
  await getDb()
    .delete(savedRecipes)
    .where(and(eq(savedRecipes.userId, userId), eq(savedRecipes.recipeId, recipeId)));
}

// ---- "I made this" posts -----------------------------------------------------------------------

interface PostRow extends Record<string, unknown> {
  id: string;
  recipe_id: number;
  recipe_title: string;
  author: string;
  body: string;
  rating: number | null;
  created_at: string | Date;
  user_id: string;
}

function toPost(row: PostRow, viewerId: string | undefined): RecipePost {
  return {
    id: row.id,
    recipe_id: row.recipe_id,
    recipe_title: row.recipe_title,
    author: row.author,
    body: row.body,
    rating: row.rating,
    created_at: new Date(row.created_at).toISOString(),
    mine: viewerId !== undefined && row.user_id === viewerId,
  };
}

const POST_SELECT = sql`
  SELECT rp.id, rp.recipe_id, r.title AS recipe_title, rp.body, rp.rating, rp.created_at,
         rp.user_id, coalesce(p.display_name, 'A Thyme cook') AS author
  FROM recipe_posts rp
  JOIN recipes r ON r.id = rp.recipe_id
  LEFT JOIN profiles p ON p.user_id = rp.user_id`;

export async function listPostsForRecipe(
  recipeId: number,
  viewerId: string | undefined,
): Promise<RecipePost[]> {
  const rows = (await getDb().execute(sql`
    ${POST_SELECT}
    WHERE rp.recipe_id = ${recipeId}
    ORDER BY rp.created_at DESC
    LIMIT 100
  `)) as unknown as PostRow[];
  return rows.map((row) => toPost(row, viewerId));
}

export async function listRecentPosts(
  limit: number,
  viewerId: string | undefined,
): Promise<RecipePost[]> {
  const rows = (await getDb().execute(sql`
    ${POST_SELECT}
    ORDER BY rp.created_at DESC
    LIMIT ${limit}
  `)) as unknown as PostRow[];
  return rows.map((row) => toPost(row, viewerId));
}

export async function createPost(
  userId: string,
  recipeId: number,
  input: PostInput,
): Promise<string> {
  const [row] = await getDb()
    .insert(recipePosts)
    .values({ userId, recipeId, body: input.body, rating: input.rating })
    .returning({ id: recipePosts.id });
  return row!.id;
}

export async function deleteOwnPost(userId: string, postId: string): Promise<boolean> {
  const removed = await getDb()
    .delete(recipePosts)
    .where(and(eq(recipePosts.id, postId), eq(recipePosts.userId, userId)))
    .returning({ id: recipePosts.id });
  return removed.length > 0;
}
