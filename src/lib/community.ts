import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "./api";
import { isDemoSession } from "./demo-auth";
import type { RecipeSummary } from "./types";

/**
 * The signed-in user's saved recipes, shared by every Save button on the page.
 * Disabled in local demo mode (there is no account to save to).
 */
export function useSavedRecipes() {
  const enabled = !isDemoSession();
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: ["saved-recipes"],
    queryFn: () => api<{ recipes: RecipeSummary[] }>("/api/me/saved"),
    enabled,
    retry: false,
    staleTime: 60_000,
  });
  const mutation = useMutation({
    mutationFn: ({ id, save }: { id: number; save: boolean }) =>
      api(`/api/me/saved/${id}`, { method: save ? "PUT" : "DELETE" }),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["saved-recipes"] }),
  });

  const recipes = query.data?.recipes ?? [];
  const ids = new Set(recipes.map((r) => r.id));
  return {
    /** False in demo mode or when saving is unavailable (no database). */
    available: enabled && !query.isError,
    recipes,
    ids,
    isLoading: query.isLoading,
    error: query.error,
    toggle: (id: number) => mutation.mutate({ id, save: !ids.has(id) }),
    pendingId: mutation.isPending ? mutation.variables?.id : undefined,
    toggleError: mutation.error,
  };
}

export function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}
