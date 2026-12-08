import { r as __toESM } from "../_runtime.mjs";
import { r as isDemoSession, t as api } from "./api-DOfBQFpN.mjs";
import { a as require_react, i as useQueryClient, o as require_jsx_runtime } from "../_libs/react+tanstack__react-query.mjs";
import { b as useNavigate } from "../_libs/@tanstack/react-router+[...].mjs";
//#region node_modules/.nitro/vite/services/ssr/assets/share-DBnfZec4.js
var import_react = /* @__PURE__ */ __toESM(require_react());
var import_jsx_runtime = require_jsx_runtime();
/** Categories offered when sharing a recipe (same as the built-in catalog). */
var RECIPE_CATEGORIES = [
	"Breakfast",
	"Appetizers & Snacks",
	"Soups & Salads",
	"Pasta & Noodles",
	"Chicken & Poultry",
	"Beef, Pork & Lamb",
	"Seafood",
	"Vegetarian & Vegan",
	"Sides",
	"Desserts",
	"Drinks",
	"Baking & Bread"
];
var RECIPE_DIFFICULTIES = [
	"Easy",
	"Medium",
	"Hard"
];
var inputClass = "mt-1 w-full rounded-lg border px-3 py-2 text-base text-ink outline-none focus:ring-2";
var inputStyle = {
	background: "var(--parchment)",
	borderColor: "var(--parchment-dark)"
};
var lines = (text) => text.split("\n").map((l) => l.trim()).filter(Boolean);
function SharePage() {
	const navigate = useNavigate();
	const queryClient = useQueryClient();
	const [form, setForm] = (0, import_react.useState)({
		title: "",
		category: RECIPE_CATEGORIES[0],
		cuisine: "",
		difficulty: "Easy",
		prep: "10",
		cook: "20",
		servings: "2",
		ingredients: "",
		instructions: "",
		tags: ""
	});
	const [busy, setBusy] = (0, import_react.useState)(false);
	const [error, setError] = (0, import_react.useState)(null);
	const set = (key) => (value) => setForm((f) => ({
		...f,
		[key]: value
	}));
	if (isDemoSession()) return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
		className: "mx-auto max-w-xl px-4 py-20 text-center text-sm text-muted-foreground",
		children: "Sharing recipes needs a real account. Exit demo mode on the Account page and sign in."
	});
	async function submit(e) {
		e.preventDefault();
		setBusy(true);
		setError(null);
		try {
			const { id } = await api("/api/community/recipes", {
				method: "POST",
				body: JSON.stringify({
					title: form.title,
					category: form.category,
					cuisine: form.cuisine,
					difficulty: form.difficulty,
					prep_time_minutes: Number(form.prep),
					cook_time_minutes: Number(form.cook),
					servings: Number(form.servings),
					ingredients: lines(form.ingredients),
					instructions: lines(form.instructions),
					tags: form.tags.split(",").map((t) => t.trim()).filter(Boolean)
				})
			});
			await queryClient.invalidateQueries({ queryKey: ["community"] });
			await queryClient.invalidateQueries({ queryKey: ["my-recipes"] });
			navigate({
				to: "/recipe/$id",
				params: { id: String(id) }
			});
		} catch (err) {
			setError(err instanceof Error ? err.message : "Couldn't share the recipe. Try again.");
			setBusy(false);
		}
	}
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
		className: "mx-auto max-w-2xl px-4 py-10",
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("h1", {
				className: "font-display text-4xl font-bold",
				style: { color: "var(--gold)" },
				children: "Share a Recipe"
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "mt-2 text-sm text-muted-foreground",
				children: "Shared recipes appear in the community and in everyone's pantry matches."
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("form", {
				onSubmit: submit,
				className: "mt-6 space-y-5 rounded-2xl p-6 shadow-lg",
				style: {
					background: "var(--card)",
					color: "var(--card-foreground)"
				},
				children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Field, {
						label: "Title",
						id: "title",
						children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
							id: "title",
							required: true,
							minLength: 3,
							maxLength: 120,
							value: form.title,
							onChange: (e) => set("title")(e.target.value),
							className: inputClass,
							style: inputStyle
						})
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
						className: "grid gap-4 sm:grid-cols-3",
						children: [
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Field, {
								label: "Category",
								id: "category",
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("select", {
									id: "category",
									value: form.category,
									onChange: (e) => set("category")(e.target.value),
									className: inputClass,
									style: inputStyle,
									children: RECIPE_CATEGORIES.map((c) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", { children: c }, c))
								})
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Field, {
								label: "Cuisine",
								id: "cuisine",
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
									id: "cuisine",
									required: true,
									minLength: 2,
									maxLength: 60,
									placeholder: "e.g. Italian",
									value: form.cuisine,
									onChange: (e) => set("cuisine")(e.target.value),
									className: inputClass,
									style: inputStyle
								})
							}),
							/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Field, {
								label: "Difficulty",
								id: "difficulty",
								children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("select", {
									id: "difficulty",
									value: form.difficulty,
									onChange: (e) => set("difficulty")(e.target.value),
									className: inputClass,
									style: inputStyle,
									children: RECIPE_DIFFICULTIES.map((d) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)("option", { children: d }, d))
								})
							})
						]
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("div", {
						className: "grid gap-4 sm:grid-cols-3",
						children: [
							[
								"prep",
								"Prep (min)",
								0,
								1440
							],
							[
								"cook",
								"Cook (min)",
								0,
								1440
							],
							[
								"servings",
								"Servings",
								1,
								24
							]
						].map(([key, label, min, max]) => /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Field, {
							label,
							id: key,
							children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
								id: key,
								type: "number",
								required: true,
								min,
								max,
								step: 1,
								value: form[key],
								onChange: (e) => set(key)(e.target.value),
								className: inputClass,
								style: inputStyle
							})
						}, key))
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Field, {
						label: "Ingredients",
						id: "ingredients",
						hint: "One per line, e.g. “2 cups rice”.",
						children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("textarea", {
							id: "ingredients",
							required: true,
							rows: 6,
							value: form.ingredients,
							onChange: (e) => set("ingredients")(e.target.value),
							className: inputClass,
							style: inputStyle
						})
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Field, {
						label: "Instructions",
						id: "instructions",
						hint: "One step per line.",
						children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("textarea", {
							id: "instructions",
							required: true,
							rows: 6,
							value: form.instructions,
							onChange: (e) => set("instructions")(e.target.value),
							className: inputClass,
							style: inputStyle
						})
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Field, {
						label: "Tags (optional)",
						id: "tags",
						hint: "Comma separated, e.g. vegetarian, quick",
						children: /* @__PURE__ */ (0, import_jsx_runtime.jsx)("input", {
							id: "tags",
							maxLength: 330,
							value: form.tags,
							onChange: (e) => set("tags")(e.target.value),
							className: inputClass,
							style: inputStyle
						})
					}),
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
						type: "submit",
						disabled: busy,
						className: "w-full rounded-xl px-5 py-3 text-sm font-semibold shadow-md disabled:opacity-60",
						style: {
							background: "var(--gold)",
							color: "var(--forest-dark)"
						},
						children: busy ? "Sharing…" : "Share with the community"
					}),
					error && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
						role: "alert",
						className: "rounded-lg px-4 py-3 text-sm",
						style: {
							background: "var(--destructive)",
							color: "var(--destructive-foreground)"
						},
						children: error
					})
				]
			})
		]
	});
}
function Field({ label, id, hint, children }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", { children: [
		/* @__PURE__ */ (0, import_jsx_runtime.jsx)("label", {
			htmlFor: id,
			className: "text-sm font-medium",
			children: label
		}),
		hint && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
			className: "text-xs text-ink/50",
			children: hint
		}),
		children
	] });
}
//#endregion
export { SharePage as component };
