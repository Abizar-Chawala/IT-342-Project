import { o as require_jsx_runtime } from "../_libs/react+tanstack__react-query.mjs";
import { y as Link } from "../_libs/@tanstack/react-router+[...].mjs";
import { n as formatDate } from "./SaveButton-CbNJB5ok.mjs";
//#region node_modules/.nitro/vite/services/ssr/assets/PostCard-B3w1O5Fm.js
var import_jsx_runtime = require_jsx_runtime();
/** One "I made this" note. `showRecipe` adds which recipe it is about (community feed). */
function PostCard({ post, onDelete, deleting, showRecipe = false }) {
	return /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("article", {
		className: "rounded-2xl p-4 shadow-md",
		style: {
			background: "var(--card)",
			color: "var(--card-foreground)"
		},
		children: [
			/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("div", {
				className: "flex flex-wrap items-baseline justify-between gap-2 text-xs text-ink/60",
				children: [/* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", { children: [
					/* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", {
						className: "font-semibold text-ink",
						children: post.author
					}),
					showRecipe && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)(import_jsx_runtime.Fragment, { children: [" made ", /* @__PURE__ */ (0, import_jsx_runtime.jsx)(Link, {
						to: "/recipe/$id",
						params: { id: String(post.recipe_id) },
						className: "font-semibold underline",
						children: post.recipe_title
					})] }),
					" ",
					"· ",
					formatDate(post.created_at)
				] }), post.rating !== null && /* @__PURE__ */ (0, import_jsx_runtime.jsxs)("span", {
					"aria-label": `${post.rating} out of 5 stars`,
					style: { color: "var(--moss)" },
					children: ["★".repeat(post.rating), "☆".repeat(5 - post.rating)]
				})]
			}),
			/* @__PURE__ */ (0, import_jsx_runtime.jsx)("p", {
				className: "mt-2 whitespace-pre-line text-sm",
				children: post.body
			}),
			post.mine && onDelete && /* @__PURE__ */ (0, import_jsx_runtime.jsx)("button", {
				type: "button",
				onClick: onDelete,
				disabled: deleting,
				className: "mt-2 text-xs underline disabled:opacity-60",
				style: { color: "var(--destructive)" },
				children: deleting ? "Deleting…" : "Delete my note"
			})
		]
	});
}
//#endregion
export { PostCard as t };
