import { t as api } from "./api-DOfBQFpN.mjs";
import { i as useQueryClient, n as useQuery, o as require_jsx_runtime, t as useMutation } from "../_libs/react+tanstack__react-query.mjs";
import { t as LanternLoader } from "./LanternLoader-iKRSqvr0.mjs";
import { y as Link } from "../_libs/@tanstack/react-router+[...].mjs";
import { t as PostCard } from "./PostCard-B3w1O5Fm.mjs";
import { t as RecipeSummaryCard } from "./RecipeSummaryCard-ChXiV4S0.mjs";
//#region node_modules/.nitro/vite/services/ssr/assets/community-BH1NvkEO.js
var import_jsx_runtime = require_jsx_runtime();
function CommunityPage() {
	const queryClient = useQueryClient();
	const feed = useQuery({
		queryKey: ["community"],
		queryFn: () => api("/api/community"),
		retry: false
	});
	const removePost = useMutation({
		mutationFn: (postId) => api(`/api/posts/${postId}`, { method: "DELETE" }),
		onSuccess: () => queryClient.invalidateQueries({ queryKey: ["community"] })
	});
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "mx-auto max-w-3xl px-4 py-10",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "flex flex-wrap items-baseline justify-between gap-3",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h1", {
					className: "font-display text-4xl font-bold",
					style: { color: "var(--gold)" },
					children: "The Community Grove"
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Link, {
					to: "/share",
					className: "rounded-xl px-5 py-2.5 text-sm font-semibold shadow-md",
					style: {
						background: "var(--gold)",
						color: "var(--forest-dark)"
					},
					children: "+ Share a recipe"
				})]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "mt-2 text-sm text-muted-foreground",
				children: "Recipes from fellow cooks, and what people made with Thyme."
			}),
			feed.isLoading ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)(LanternLoader, { label: "Gathering the community…" }) : feed.error ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "mt-8 text-sm text-muted-foreground",
				children: feed.error.message
			}) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
				className: "mt-8",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
					className: "font-display text-2xl font-semibold",
					children: "Freshly shared recipes"
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "mt-3 space-y-3",
					children: [feed.data?.recipes.length === 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
						className: "text-sm text-muted-foreground",
						children: [
							"No shared recipes yet.",
							" ",
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Link, {
								to: "/share",
								className: "underline",
								children: "Share the first one"
							}),
							"."
						]
					}), feed.data?.recipes.map((recipe) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(RecipeSummaryCard, { recipe }, recipe.id))]
				})]
			}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
				className: "mt-10",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
					className: "font-display text-2xl font-semibold",
					children: "Recently cooked"
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "mt-3 space-y-3",
					children: [feed.data?.posts.length === 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "text-sm text-muted-foreground",
						children: "No notes yet. Open any recipe and tell everyone how it went."
					}), feed.data?.posts.map((post) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(PostCard, {
						post,
						showRecipe: true,
						onDelete: () => removePost.mutate(post.id),
						deleting: removePost.isPending && removePost.variables === post.id
					}, post.id))]
				})]
			})] })
		]
	});
}
//#endregion
export { CommunityPage as component };
