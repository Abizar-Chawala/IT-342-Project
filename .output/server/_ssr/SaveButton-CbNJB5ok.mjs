import { r as isDemoSession, t as api } from "./api-DOfBQFpN.mjs";
import { i as useQueryClient, n as useQuery, o as require_jsx_runtime, t as useMutation } from "../_libs/react+tanstack__react-query.mjs";
//#region node_modules/.nitro/vite/services/ssr/assets/SaveButton-CbNJB5ok.js
var import_jsx_runtime = require_jsx_runtime();
/**
* The signed-in user's saved recipes, shared by every Save button on the page.
* Disabled in local demo mode (there is no account to save to).
*/
function useSavedRecipes() {
	const enabled = !isDemoSession();
	const queryClient = useQueryClient();
	const query = useQuery({
		queryKey: ["saved-recipes"],
		queryFn: () => api("/api/me/saved"),
		enabled,
		retry: false,
		staleTime: 6e4
	});
	const mutation = useMutation({
		mutationFn: ({ id, save }) => api(`/api/me/saved/${id}`, { method: save ? "PUT" : "DELETE" }),
		onSettled: () => queryClient.invalidateQueries({ queryKey: ["saved-recipes"] })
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
		toggle: (id) => mutation.mutate({
			id,
			save: !ids.has(id)
		}),
		pendingId: mutation.isPending ? mutation.variables?.id : void 0,
		toggleError: mutation.error
	};
}
function formatDate(iso) {
	return new Date(iso).toLocaleDateString(void 0, {
		month: "short",
		day: "numeric",
		year: "numeric"
	});
}
/** Bookmark toggle. Hidden when saving is unavailable (local demo mode, no database). */
function SaveButton({ recipeId }) {
	const saved = useSavedRecipes();
	if (!saved.available) return null;
	const isSaved = saved.ids.has(recipeId);
	const busy = saved.pendingId === recipeId || saved.isLoading;
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
		type: "button",
		onClick: () => saved.toggle(recipeId),
		disabled: busy,
		"aria-pressed": isSaved,
		className: "rounded-full border px-3 py-1 text-xs font-semibold transition-colors disabled:opacity-60",
		style: isSaved ? {
			background: "var(--moss)",
			color: "var(--parchment)",
			borderColor: "var(--moss)"
		} : {
			borderColor: "var(--moss)",
			color: "var(--moss)"
		},
		children: isSaved ? "★ Saved" : "☆ Save"
	});
}
//#endregion
export { formatDate as n, useSavedRecipes as r, SaveButton as t };
