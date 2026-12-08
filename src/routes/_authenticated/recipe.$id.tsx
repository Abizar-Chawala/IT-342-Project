import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { LanternLoader } from "@/components/LanternLoader";
import { PostCard } from "@/components/PostCard";
import { SaveButton } from "@/components/SaveButton";
import { api } from "@/lib/api";
import { isDemoSession } from "@/lib/demo-auth";
import type { Recipe, RecipePost } from "@/lib/types";

export const Route = createFileRoute("/_authenticated/recipe/$id")({
  head: () => ({
    meta: [
      { title: "Recipe — Thyme" },
      { name: "description", content: "A Thyme recipe and notes from cooks who made it." },
    ],
  }),
  component: RecipePage,
});

function RecipePage() {
  const { id } = Route.useParams();
  const recipe = useQuery({
    queryKey: ["recipe", id],
    queryFn: () => api<{ recipe: Recipe }>(`/api/recipes/${encodeURIComponent(id)}`),
    retry: false,
  });

  if (recipe.isLoading) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12">
        <LanternLoader label="Fetching the recipe…" />
      </div>
    );
  }
  if (recipe.error || !recipe.data) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center">
        <p className="text-sm text-muted-foreground">
          {recipe.error instanceof Error ? recipe.error.message : "Recipe not found."}
        </p>
        <Link to="/community" className="mt-4 inline-block text-sm underline">
          Back to the community
        </Link>
      </div>
    );
  }

  const r = recipe.data.recipe;
  const totalTime = r.prep_time_minutes + r.cook_time_minutes;
  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <article
        className="rounded-2xl p-6 shadow-lg"
        style={{ background: "var(--card)", color: "var(--card-foreground)" }}
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <h1 className="font-display text-4xl font-bold leading-tight">{r.title}</h1>
          <SaveButton recipeId={r.id} />
        </div>
        <p className="mt-2 text-xs uppercase tracking-wide text-ink/50">
          {r.category} · {r.cuisine} · {totalTime} min ({r.prep_time_minutes} prep +{" "}
          {r.cook_time_minutes} cook) · serves {r.servings} · {r.difficulty}
        </p>
        {r.author && <p className="mt-1 text-sm text-ink/70">Shared by {r.author}</p>}
        {r.tags.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {r.tags.map((tag) => (
              <span
                key={tag}
                className="rounded-full px-2.5 py-0.5 text-xs"
                style={{ background: "var(--gold-soft)" }}
              >
                {tag}
              </span>
            ))}
          </div>
        )}

        <h2 className="mt-6 font-display text-2xl font-semibold">Ingredients</h2>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
          {r.ingredients.map((line, i) => (
            <li key={i}>{line}</li>
          ))}
        </ul>

        <h2 className="mt-6 font-display text-2xl font-semibold">Instructions</h2>
        <ol className="mt-2 list-decimal space-y-2 pl-5 text-sm leading-relaxed text-ink/80">
          {r.instructions.map((step, i) => (
            <li key={i}>{step}</li>
          ))}
        </ol>
      </article>

      <CooksNotes recipeId={r.id} />
    </div>
  );
}

function CooksNotes({ recipeId }: { recipeId: number }) {
  const queryClient = useQueryClient();
  const demo = isDemoSession();
  const posts = useQuery({
    queryKey: ["posts", recipeId],
    queryFn: () => api<{ posts: RecipePost[] }>(`/api/recipes/${recipeId}/posts`),
    retry: false,
  });
  const [body, setBody] = useState("");
  const [rating, setRating] = useState("");

  const refresh = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: ["posts", recipeId] }),
      queryClient.invalidateQueries({ queryKey: ["community"] }),
    ]);
  const create = useMutation({
    mutationFn: () =>
      api(`/api/recipes/${recipeId}/posts`, {
        method: "POST",
        body: JSON.stringify({ body, rating: rating ? Number(rating) : null }),
      }),
    onSuccess: () => {
      setBody("");
      setRating("");
      return refresh();
    },
  });
  const remove = useMutation({
    mutationFn: (postId: string) => api(`/api/posts/${postId}`, { method: "DELETE" }),
    onSuccess: refresh,
  });

  return (
    <section className="mt-10">
      <h2 className="font-display text-3xl font-semibold" style={{ color: "var(--gold)" }}>
        Cook's notes
      </h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Made this with Thyme? Tell the grove how it turned out.
      </p>

      {demo ? (
        <p className="mt-4 text-sm text-muted-foreground">
          Sign in with an account to post notes. Local demo mode can only read.
        </p>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (body.trim()) create.mutate();
          }}
          className="mt-4 space-y-3 rounded-2xl p-5 shadow-md"
          style={{ background: "var(--card)", color: "var(--card-foreground)" }}
        >
          <label htmlFor="post-body" className="text-sm font-medium">
            I made this!
          </label>
          <textarea
            id="post-body"
            required
            maxLength={1000}
            rows={3}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="What did you change? How did it taste?"
            className="w-full rounded-lg border px-3 py-2 text-base text-ink outline-none focus:ring-2"
            style={{ background: "var(--parchment)", borderColor: "var(--parchment-dark)" }}
          />
          <div className="flex flex-wrap items-center gap-3">
            <label htmlFor="post-rating" className="text-sm">
              Rating
            </label>
            <select
              id="post-rating"
              value={rating}
              onChange={(e) => setRating(e.target.value)}
              className="rounded-lg border px-2 py-1.5 text-sm text-ink"
              style={{ background: "var(--parchment)", borderColor: "var(--parchment-dark)" }}
            >
              <option value="">No rating</option>
              {[5, 4, 3, 2, 1].map((n) => (
                <option key={n} value={n}>
                  {"★".repeat(n)}
                </option>
              ))}
            </select>
            <button
              type="submit"
              disabled={create.isPending || !body.trim()}
              className="ml-auto rounded-xl px-5 py-2 text-sm font-semibold shadow-md disabled:opacity-60"
              style={{ background: "var(--gold)", color: "var(--forest-dark)" }}
            >
              {create.isPending ? "Posting…" : "Post"}
            </button>
          </div>
          {create.error && (
            <p role="alert" className="text-sm" style={{ color: "var(--destructive)" }}>
              {create.error.message}
            </p>
          )}
        </form>
      )}

      <div className="mt-5 space-y-3">
        {posts.isLoading && <p className="text-sm text-muted-foreground">Loading notes…</p>}
        {posts.error && (
          <p className="text-sm text-muted-foreground">
            Notes are unavailable: {posts.error.message}
          </p>
        )}
        {posts.data?.posts.length === 0 && (
          <p className="text-sm text-muted-foreground">No notes yet. Be the first!</p>
        )}
        {posts.data?.posts.map((post) => (
          <PostCard
            key={post.id}
            post={post}
            onDelete={() => remove.mutate(post.id)}
            deleting={remove.isPending && remove.variables === post.id}
          />
        ))}
      </div>
    </section>
  );
}
