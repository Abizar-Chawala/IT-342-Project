import { _ as createFileRoute, g as lazyRouteComponent } from "../_libs/@tanstack/react-router+[...].mjs";
//#region node_modules/.nitro/vite/services/ssr/assets/recipe._id-V93YHuth.js
var $$splitComponentImporter = () => import("./recipe._id-CaR0oVs8.mjs");
var Route = createFileRoute("/_authenticated/recipe/$id")({
	head: () => ({ meta: [{ title: "Recipe — Thyme" }, {
		name: "description",
		content: "A Thyme recipe and notes from cooks who made it."
	}] }),
	component: lazyRouteComponent($$splitComponentImporter, "component")
});
//#endregion
export { Route as t };
