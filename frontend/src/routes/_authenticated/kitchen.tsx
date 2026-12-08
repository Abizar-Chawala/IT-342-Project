import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { LanternLoader } from "@/components/LanternLoader";
import { RecipeSummaryCard } from "@/components/RecipeSummaryCard";
import { api } from "@/lib/api";
import { useSavedRecipes } from "@/lib/community";
import { isDemoSession } from "@/lib/demo-auth";
import type { RecipeSummary } from "@/lib/types";

export const Route = createFileRoute("/_authenticated/kitchen")({
  head: () => ({
    meta: [
      { title: "My Kitchen — Thyme" },
      { name: "description", content: "Your saved recipes and the recipes you shared." },
    ],
  }),
  component: KitchenPage,
});

function KitchenPage() {
  if (isDemoSession()) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center text-sm text-muted-foreground">
        My Kitchen keeps recipes in your account. Exit demo mode on the Account page and sign in.
      </div>
    );
  }
  return <Kitchen />;
}

function Kitchen() {
  const saved = useSavedRecipes();
  const queryClient = useQueryClient();
  const mine = useQuery({
    queryKey: ["my-recipes"],
    queryFn: () => api<{ recipes: RecipeSummary[] }>("/api/me/recipes"),
    retry: false,
  });
  const remove = useMutation({
    mutationFn: (id: number) => api(`/api/community/recipes/${id}`, { method: "DELETE" }),
    onSuccess: () =>
      Promise.all(
        ["my-recipes", "community", "saved-recipes"].map((key) =>
          queryClient.invalidateQueries({ queryKey: [key] }),
        ),
      ),
  });

  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <h1 className="font-display text-4xl font-bold" style={{ color: "var(--gold)" }}>
        My Kitchen
      </h1>

      <section className="mt-8">
        <h2 className="font-display text-2xl font-semibold">Saved recipes</h2>
        <div className="mt-3 space-y-3">
          {saved.isLoading && <LanternLoader label="Opening your recipe box…" />}
          {saved.error && <p className="text-sm text-muted-foreground">{saved.error.message}</p>}
          {saved.toggleError && (
            <p role="alert" className="text-sm text-destructive">
              {saved.toggleError.message}
            </p>
          )}
          {!saved.isLoading && !saved.error && saved.recipes.length === 0 && (
            <p className="text-sm text-muted-foreground">
              Nothing saved yet. Tap ☆ Save on any recipe from{" "}
              <Link to="/search" className="underline">
                your pantry results
              </Link>{" "}
              or the{" "}
              <Link to="/community" className="underline">
                community
              </Link>
              .
            </p>
          )}
          {saved.recipes.map((recipe) => (
            <RecipeSummaryCard key={recipe.id} recipe={recipe} />
          ))}
        </div>
      </section>

      <section className="mt-10">
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <h2 className="font-display text-2xl font-semibold">Recipes I shared</h2>
          <Link to="/share" className="text-sm underline" style={{ color: "var(--gold)" }}>
            + Share a recipe
          </Link>
        </div>
        <div className="mt-3 space-y-3">
          {mine.error && <p className="text-sm text-muted-foreground">{mine.error.message}</p>}
          {remove.error && (
            <p role="alert" className="text-sm text-destructive">
              {remove.error.message}
            </p>
          )}
          {mine.data?.recipes.length === 0 && (
            <p className="text-sm text-muted-foreground">You haven't shared any recipes yet.</p>
          )}
          {mine.data?.recipes.map((recipe) => (
            <RecipeSummaryCard
              key={recipe.id}
              recipe={recipe}
              actions={
                <button
                  type="button"
                  disabled={remove.isPending && remove.variables === recipe.id}
                  onClick={() => {
                    if (window.confirm(`Delete “${recipe.title}” from the community?`)) {
                      remove.mutate(recipe.id);
                    }
                  }}
                  className="rounded-full border px-3 py-1 text-xs font-semibold disabled:opacity-60"
                  style={{ borderColor: "var(--destructive)", color: "var(--destructive)" }}
                >
                  Delete
                </button>
              }
            />
          ))}
        </div>
      </section>
    </div>
  );
}
