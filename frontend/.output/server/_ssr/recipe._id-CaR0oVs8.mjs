import { r as __toESM } from "../_runtime.mjs";
import { r as isDemoSession, t as api } from "./api-DOfBQFpN.mjs";
import { a as require_react, i as useQueryClient, n as useQuery, o as require_jsx_runtime, t as useMutation } from "../_libs/react+tanstack__react-query.mjs";
import { t as LanternLoader } from "./LanternLoader-iKRSqvr0.mjs";
import { y as Link } from "../_libs/@tanstack/react-router+[...].mjs";
import { t as SaveButton } from "./SaveButton-CbNJB5ok.mjs";
import { t as PostCard } from "./PostCard-B3w1O5Fm.mjs";
import { t as Route } from "./recipe._id-V93YHuth.mjs";
//#region node_modules/.nitro/vite/services/ssr/assets/recipe._id-CaR0oVs8.js
var import_react = /* @__PURE__ */ __toESM(require_react());
var import_jsx_runtime = require_jsx_runtime();
function RecipePage() {
	const { id } = Route.useParams();
	const recipe = useQuery({
		queryKey: ["recipe", id],
		queryFn: () => api(`/api/recipes/${encodeURIComponent(id)}`),
		retry: false
	});
	if (recipe.isLoading) return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
		className: "mx-auto max-w-3xl px-4 py-12",
		children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)(LanternLoader, { label: "Fetching the recipe…" })
	});
	if (recipe.error || !recipe.data) return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "mx-auto max-w-xl px-4 py-20 text-center",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
			className: "text-sm text-muted-foreground",
			children: recipe.error instanceof Error ? recipe.error.message : "Recipe not found."
		}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Link, {
			to: "/community",
			className: "mt-4 inline-block text-sm underline",
			children: "Back to the community"
		})]
	});
	const r = recipe.data.recipe;
	const totalTime = r.prep_time_minutes + r.cook_time_minutes;
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "mx-auto max-w-3xl px-4 py-10",
		children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("article", {
			className: "rounded-2xl p-6 shadow-lg",
			style: {
				background: "var(--card)",
				color: "var(--card-foreground)"
			},
			children: [
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex flex-wrap items-start justify-between gap-3",
					children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h1", {
						className: "font-display text-4xl font-bold leading-tight",
						children: r.title
					}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(SaveButton, { recipeId: r.id })]
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
					className: "mt-2 text-xs uppercase tracking-wide text-ink/50",
					children: [
						r.category,
						" · ",
						r.cuisine,
						" · ",
						totalTime,
						" min (",
						r.prep_time_minutes,
						" prep +",
						" ",
						r.cook_time_minutes,
						" cook) · serves ",
						r.servings,
						" · ",
						r.difficulty
					]
				}),
				r.author && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
					className: "mt-1 text-sm text-ink/70",
					children: ["Shared by ", r.author]
				}),
				r.tags.length > 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
					className: "mt-3 flex flex-wrap gap-1.5",
					children: r.tags.map((tag) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
						className: "rounded-full px-2.5 py-0.5 text-xs",
						style: { background: "var(--gold-soft)" },
						children: tag
					}, tag))
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
					className: "mt-6 font-display text-2xl font-semibold",
					children: "Ingredients"
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("ul", {
					className: "mt-2 list-disc space-y-1 pl-5 text-sm",
					children: r.ingredients.map((line, i) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("li", { children: line }, i))
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
					className: "mt-6 font-display text-2xl font-semibold",
					children: "Instructions"
				}),
				/* @__PURE__ */ (0, import_jsx_runtime.jsx)("ol", {
					className: "mt-2 list-decimal space-y-2 pl-5 text-sm leading-relaxed text-ink/80",
					children: r.instructions.map((step, i) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("li", { children: step }, i))
				})
			]
		}), /* @__PURE__ */ (0, import_jsx_runtime.jsx)(CooksNotes, { recipeId: r.id })]
	});
}
function CooksNotes({ recipeId }) {
	const queryClient = useQueryClient();
	const demo = isDemoSession();
	const posts = useQuery({
		queryKey: ["posts", recipeId],
		queryFn: () => api(`/api/recipes/${recipeId}/posts`),
		retry: false
	});
	const [body, setBody] = (0, import_react.useState)("");
	const [rating, setRating] = (0, import_react.useState)("");
	const refresh = () => Promise.all([queryClient.invalidateQueries({ queryKey: ["posts", recipeId] }), queryClient.invalidateQueries({ queryKey: ["community"] })]);
	const create = useMutation({
		mutationFn: () => api(`/api/recipes/${recipeId}/posts`, {
			method: "POST",
			body: JSON.stringify({
				body,
				rating: rating ? Number(rating) : null
			})
		}),
		onSuccess: () => {
			setBody("");
			setRating("");
			return refresh();
		}
	});
	const remove = useMutation({
		mutationFn: (postId) => api(`/api/posts/${postId}`, { method: "DELETE" }),
		onSuccess: refresh
	});
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("section", {
		className: "mt-10",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h2", {
				className: "font-display text-3xl font-semibold",
				style: { color: "var(--gold)" },
				children: "Cook's notes"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "mt-1 text-sm text-muted-foreground",
				children: "Made this with Thyme? Tell the grove how it turned out."
			}),
			demo ? /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "mt-4 text-sm text-muted-foreground",
				children: "Sign in with an account to post notes. Local demo mode can only read."
			}) : /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("form", {
				onSubmit: (e) => {
					e.preventDefault();
					if (body.trim()) create.mutate();
				},
				className: "mt-4 space-y-3 rounded-2xl p-5 shadow-md",
				style: {
					background: "var(--card)",
					color: "var(--card-foreground)"
				},
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
						htmlFor: "post-body",
						className: "text-sm font-medium",
						children: "I made this!"
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("textarea", {
						id: "post-body",
						required: true,
						maxLength: 1e3,
						rows: 3,
						value: body,
						onChange: (e) => setBody(e.target.value),
						placeholder: "What did you change? How did it taste?",
						className: "w-full rounded-lg border px-3 py-2 text-base text-ink outline-none focus:ring-2",
						style: {
							background: "var(--parchment)",
							borderColor: "var(--parchment-dark)"
						}
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "flex flex-wrap items-center gap-3",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
								htmlFor: "post-rating",
								className: "text-sm",
								children: "Rating"
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("select", {
								id: "post-rating",
								value: rating,
								onChange: (e) => setRating(e.target.value),
								className: "rounded-lg border px-2 py-1.5 text-sm text-ink",
								style: {
									background: "var(--parchment)",
									borderColor: "var(--parchment-dark)"
								},
								children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
									value: "",
									children: "No rating"
								}), [
									5,
									4,
									3,
									2,
									1
								].map((n) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", {
									value: n,
									children: "★".repeat(n)
								}, n))]
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
								type: "submit",
								disabled: create.isPending || !body.trim(),
								className: "ml-auto rounded-xl px-5 py-2 text-sm font-semibold shadow-md disabled:opacity-60",
								style: {
									background: "var(--gold)",
									color: "var(--forest-dark)"
								},
								children: create.isPending ? "Posting…" : "Post"
							})
						]
					}),
					create.error && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						role: "alert",
						className: "text-sm",
						style: { color: "var(--destructive)" },
						children: create.error.message
					})
				]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "mt-5 space-y-3",
				children: [
					posts.isLoading && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "text-sm text-muted-foreground",
						children: "Loading notes…"
					}),
					posts.error && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
						className: "text-sm text-muted-foreground",
						children: ["Notes are unavailable: ", posts.error.message]
					}),
					posts.data?.posts.length === 0 && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						className: "text-sm text-muted-foreground",
						children: "No notes yet. Be the first!"
					}),
					posts.data?.posts.map((post) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(PostCard, {
						post,
						onDelete: () => remove.mutate(post.id),
						deleting: remove.isPending && remove.variables === post.id
					}, post.id))
				]
			})
		]
	});
}
//#endregion
export { RecipePage as component };
