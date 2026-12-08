import { r as isDemoSession, t as api } from "./api-DOfBQFpN.mjs";
import { i as useQueryClient, n as useQuery, o as require_jsx_runtime, t as useMutation } from "../_libs/react+tanstack__react-query.mjs";
import { t as LanternLoader } from "./LanternLoader-iKRSqvr0.mjs";
import { y as Link } from "../_libs/@tanstack/react-router+[...].mjs";
import { r as useSavedRecipes } from "./SaveButton-CbNJB5ok.mjs";
import { t as RecipeSummaryCard } from "./RecipeSummaryCard-ChXiV4S0.mjs";
//#region node_modules/.nitro/vite/services/ssr/assets/kitchen-DBE3Hm1G.js
var import_jsx_runtime = require_jsx_runtime();
function KitchenPage() {
	if (isDemoSession()) return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
		className: "mx-auto max-w-xl px-4 py-20 text-center text-sm text-muted-foreground",
		children: "My Kitchen keeps recipes in your account. Exit demo mode on the Account page and sign in."
	});
	return /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Kitchen, {});
}
function Kitchen() {
	const saved = useSavedRecipes();
	const queryClient = useQueryClient();
	const mine = useQuery({
		queryKey: ["my-recipes"],
		queryFn: () => api("/api/me/recipes"),
		retry: false
	});
	const remove = useMutation({
		mutationFn: (id) => api(`/api/community/recipes/${id}`, { method: "DELETE" }),
		onSuccess: () => Promise.all([
			"my-recipes",
			"community",
			"saved-recipes"
		].map((key) => queryClient.invalidateQueries({ queryKey: [key] })))
	});
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "mx-auto max-w-3xl px-4 py-10",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h1", {
				className: "font-display text-4xl font-bold",
				style: { color: "var(--gold)" },
				children: "My Kitchen"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
				className: "mt-8",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
					className: "font-display text-2xl font-semibold",
					children: "Saved recipes"
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "mt-3 space-y-3",
					children: [
						saved.isLoading && /* @__PURE__ */ (0, import_jsx_runtime.jsx)(LanternLoader, { label: "Opening your recipe box…" }),
						saved.error && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							className: "text-sm text-muted-foreground",
							children: saved.error.message
						}),
						saved.toggleError && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							role: "alert",
							className: "text-sm text-destructive",
							children: saved.toggleError.message
						}),
						!saved.isLoading && !saved.error && saved.recipes.length === 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
							className: "text-sm text-muted-foreground",
							children: [
								"Nothing saved yet. Tap ☆ Save on any recipe from",
								" ",
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Link, {
									to: "/search",
									className: "underline",
									children: "your pantry results"
								}),
								" ",
								"or the",
								" ",
								/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Link, {
									to: "/community",
									className: "underline",
									children: "community"
								}),
								"."
							]
						}),
						saved.recipes.map((recipe) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(RecipeSummaryCard, { recipe }, recipe.id))
					]
				})]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
				className: "mt-10",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex flex-wrap items-baseline justify-between gap-3",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
						className: "font-display text-2xl font-semibold",
						children: "Recipes I shared"
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Link, {
						to: "/share",
						className: "text-sm underline",
						style: { color: "var(--gold)" },
						children: "+ Share a recipe"
					})]
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "mt-3 space-y-3",
					children: [
						mine.error && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							className: "text-sm text-muted-foreground",
							children: mine.error.message
						}),
						remove.error && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							role: "alert",
							className: "text-sm text-destructive",
							children: remove.error.message
						}),
						mine.data?.recipes.length === 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
							className: "text-sm text-muted-foreground",
							children: "You haven't shared any recipes yet."
						}),
						mine.data?.recipes.map((recipe) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(RecipeSummaryCard, {
							recipe,
							actions: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "button",
								disabled: remove.isPending && remove.variables === recipe.id,
								onClick: () => {
									if (window.confirm(`Delete “${recipe.title}” from the community?`)) remove.mutate(recipe.id);
								},
								className: "rounded-full border px-3 py-1 text-xs font-semibold disabled:opacity-60",
								style: {
									borderColor: "var(--destructive)",
									color: "var(--destructive)"
								},
								children: "Delete"
							})
						}, recipe.id))
					]
				})]
			})
		]
	});
}
//#endregion
export { KitchenPage as component };
