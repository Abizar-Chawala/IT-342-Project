import { useSavedRecipes } from "@/lib/community";

/** Bookmark toggle. Hidden when saving is unavailable (local demo mode, no database). */
export function SaveButton({ recipeId }: { recipeId: number }) {
  const saved = useSavedRecipes();
  if (!saved.available) return null;
  const isSaved = saved.ids.has(recipeId);
  const busy = saved.pendingId === recipeId || saved.isLoading;

  return (
    <button
      type="button"
      onClick={() => saved.toggle(recipeId)}
      disabled={busy}
      aria-pressed={isSaved}
      className="rounded-full border px-3 py-1 text-xs font-semibold transition-colors disabled:opacity-60"
      style={
        isSaved
          ? { background: "var(--moss)", color: "var(--parchment)", borderColor: "var(--moss)" }
          : { borderColor: "var(--moss)", color: "var(--moss)" }
      }
    >
      {isSaved ? "★ Saved" : "☆ Save"}
    </button>
  );
}
