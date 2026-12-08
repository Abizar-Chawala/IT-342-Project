import { o as require_jsx_runtime } from "../_libs/react+tanstack__react-query.mjs";
import { y as Link } from "../_libs/@tanstack/react-router+[...].mjs";
import { t as SaveButton } from "./SaveButton-CbNJB5ok.mjs";
//#region node_modules/.nitro/vite/services/ssr/assets/RecipeSummaryCard-ChXiV4S0.js
var import_jsx_runtime = require_jsx_runtime();
/** Compact recipe row used by the community feed and My Kitchen. */
function RecipeSummaryCard({ recipe, actions }) {
	const totalTime = recipe.prep_time_minutes + recipe.cook_time_minutes;
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("article", {
		className: "fade-up rounded-2xl p-4 shadow-md",
		style: {
			background: "var(--card)",
			color: "var(--card-foreground)"
		},
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "flex flex-wrap items-start justify-between gap-2",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsx)(Link, {
					to: "/recipe/$id",
					params: { id: String(recipe.id) },
					className: "font-display text-xl font-semibold leading-tight hover:underline",
					children: recipe.title
				}), /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
					className: "flex items-center gap-2",
					children: [actions, /* @__PURE__ */ (0, import_jsx_runtime.jsx)(SaveButton, { recipeId: recipe.id })]
				})]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
				className: "mt-1 text-xs uppercase tracking-wide text-ink/50",
				children: [
					recipe.category,
					" · ",
					recipe.cuisine,
					" · ",
					totalTime,
					" min · ",
					recipe.difficulty,
					" ·",
					" ",
					recipe.ingredient_count,
					" ingredients"
				]
			}),
			recipe.author && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("p", {
				className: "mt-1 text-xs text-ink/60",
				children: ["Shared by ", recipe.author]
			})
		]
	});
}
//#endregion
export { RecipeSummaryCard as t };
