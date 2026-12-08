import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import type { RecipeSummary } from "@/lib/types";
import { SaveButton } from "./SaveButton";

/** Compact recipe row used by the community feed and My Kitchen. */
export function RecipeSummaryCard({
  recipe,
  actions,
}: {
  recipe: RecipeSummary;
  actions?: ReactNode;
}) {
  const totalTime = recipe.prep_time_minutes + recipe.cook_time_minutes;
  return (
    <article
      className="fade-up rounded-2xl p-4 shadow-md"
      style={{ background: "var(--card)", color: "var(--card-foreground)" }}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <Link
          to="/recipe/$id"
          params={{ id: String(recipe.id) }}
          className="font-display text-xl font-semibold leading-tight hover:underline"
        >
          {recipe.title}
        </Link>
        <div className="flex items-center gap-2">
          {actions}
          <SaveButton recipeId={recipe.id} />
        </div>
      </div>
      <p className="mt-1 text-xs uppercase tracking-wide text-ink/50">
        {recipe.category} · {recipe.cuisine} · {totalTime} min · {recipe.difficulty} ·{" "}
        {recipe.ingredient_count} ingredients
      </p>
      {recipe.author && <p className="mt-1 text-xs text-ink/60">Shared by {recipe.author}</p>}
    </article>
  );
}
