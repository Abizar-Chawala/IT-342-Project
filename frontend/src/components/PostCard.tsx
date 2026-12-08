import { Link } from "@tanstack/react-router";
import { formatDate } from "@/lib/community";
import type { RecipePost } from "@/lib/types";

/** One "I made this" note. `showRecipe` adds which recipe it is about (community feed). */
export function PostCard({
  post,
  onDelete,
  deleting,
  showRecipe = false,
}: {
  post: RecipePost;
  onDelete?: () => void;
  deleting?: boolean;
  showRecipe?: boolean;
}) {
  return (
    <article
      className="rounded-2xl p-4 shadow-md"
      style={{ background: "var(--card)", color: "var(--card-foreground)" }}
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs text-ink/60">
        <span>
          <span className="font-semibold text-ink">{post.author}</span>
          {showRecipe && (
            <>
              {" made "}
              <Link
                to="/recipe/$id"
                params={{ id: String(post.recipe_id) }}
                className="font-semibold underline"
              >
                {post.recipe_title}
              </Link>
            </>
          )}{" "}
          · {formatDate(post.created_at)}
        </span>
        {post.rating !== null && (
          <span aria-label={`${post.rating} out of 5 stars`} style={{ color: "var(--moss)" }}>
            {"★".repeat(post.rating)}
            {"☆".repeat(5 - post.rating)}
          </span>
        )}
      </div>
      <p className="mt-2 whitespace-pre-line text-sm">{post.body}</p>
      {post.mine && onDelete && (
        <button
          type="button"
          onClick={onDelete}
          disabled={deleting}
          className="mt-2 text-xs underline disabled:opacity-60"
          style={{ color: "var(--destructive)" }}
        >
          {deleting ? "Deleting…" : "Delete my note"}
        </button>
      )}
    </article>
  );
}
