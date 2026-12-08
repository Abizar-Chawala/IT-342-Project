import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { LanternLoader } from "@/components/LanternLoader";
import { PostCard } from "@/components/PostCard";
import { RecipeSummaryCard } from "@/components/RecipeSummaryCard";
import { api } from "@/lib/api";
import type { RecipePost, RecipeSummary } from "@/lib/types";

export const Route = createFileRoute("/_authenticated/community")({
  head: () => ({
    meta: [
      { title: "Community — Thyme" },
      {
        name: "description",
        content: "Recipes shared by Thyme cooks, and notes from people who made them.",
      },
    ],
  }),
  component: CommunityPage,
});

function CommunityPage() {
  const queryClient = useQueryClient();
  const feed = useQuery({
    queryKey: ["community"],
    queryFn: () => api<{ recipes: RecipeSummary[]; posts: RecipePost[] }>("/api/community"),
    retry: false,
  });
  const removePost = useMutation({
    mutationFn: (postId: string) => api(`/api/posts/${postId}`, { method: "DELETE" }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["community"] }),
  });

  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h1 className="font-display text-4xl font-bold" style={{ color: "var(--gold)" }}>
          The Community Grove
        </h1>
        <Link
          to="/share"
          className="rounded-xl px-5 py-2.5 text-sm font-semibold shadow-md"
          style={{ background: "var(--gold)", color: "var(--forest-dark)" }}
        >
          + Share a recipe
        </Link>
      </div>
      <p className="mt-2 text-sm text-muted-foreground">
        Recipes from fellow cooks, and what people made with Thyme.
      </p>

      {feed.isLoading ? (
        <LanternLoader label="Gathering the community…" />
      ) : feed.error ? (
        <p className="mt-8 text-sm text-muted-foreground">{feed.error.message}</p>
      ) : (
        <>
          <section className="mt-8">
            <h2 className="font-display text-2xl font-semibold">Freshly shared recipes</h2>
            <div className="mt-3 space-y-3">
              {feed.data?.recipes.length === 0 && (
                <p className="text-sm text-muted-foreground">
                  No shared recipes yet.{" "}
                  <Link to="/share" className="underline">
                    Share the first one
                  </Link>
                  .
                </p>
              )}
              {feed.data?.recipes.map((recipe) => (
                <RecipeSummaryCard key={recipe.id} recipe={recipe} />
              ))}
            </div>
          </section>

          <section className="mt-10">
            <h2 className="font-display text-2xl font-semibold">Recently cooked</h2>
            <div className="mt-3 space-y-3">
              {feed.data?.posts.length === 0 && (
                <p className="text-sm text-muted-foreground">
                  No notes yet. Open any recipe and tell everyone how it went.
                </p>
              )}
              {feed.data?.posts.map((post) => (
                <PostCard
                  key={post.id}
                  post={post}
                  showRecipe
                  onDelete={() => removePost.mutate(post.id)}
                  deleting={removePost.isPending && removePost.variables === post.id}
                />
              ))}
            </div>
          </section>
        </>
      )}
    </div>
  );
}
