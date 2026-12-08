globalThis.__nitro_main__ = import.meta.url;
import { i as serve, r as NodeResponse } from "./_libs/h3-v2+rou3+srvx.mjs";
import { i as toEventHandler, n as defineHandler, o as HTTPError, r as defineLazyEventHandler, t as H3Core } from "./_libs/h3+rou3+srvx.mjs";
import { i as withoutTrailingSlash, n as joinURL, r as withLeadingSlash, t as decodePath } from "./_libs/ufo.mjs";
import { promises } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
//#region #nitro-vite-setup
function lazyService(loader) {
	let promise, mod;
	return { fetch(req) {
		if (mod) return mod.fetch(req);
		if (!promise) promise = loader().then((_mod) => mod = _mod.default || _mod);
		return promise.then((mod) => mod.fetch(req));
	} };
}
var services = { ["ssr"]: lazyService(() => import("./_ssr/ssr.mjs")) };
globalThis.__nitro_vite_envs__ = services;
//#endregion
//#region node_modules/nitro/dist/runtime/internal/route-rules.mjs
var headers = ((m) => function headersRouteRule(event) {
	for (const [key, value] of Object.entries(m.options || {})) event.res.headers.set(key, value);
});
//#endregion
//#region #nitro/virtual/public-assets-data
var public_assets_data_default = {
	"/favicon.ico": {
		"type": "image/vnd.microsoft.icon",
		"etag": "\"4f95-3RXc3p2mhEAs1WBwaIvE0Y0uu0Y\"",
		"mtime": "2026-12-08T19:30:40.320Z",
		"size": 20373,
		"path": "../public/favicon.ico"
	},
	"/robots.txt": {
		"type": "text/plain; charset=utf-8",
		"etag": "\"a0-CKGXSIe7TSsqDTmGm/nY1t/o5d0\"",
		"mtime": "2026-12-08T19:30:40.329Z",
		"size": 160,
		"path": "../public/robots.txt"
	},
	"/assets/account-DaKCPf8R.js": {
		"type": "text/javascript; charset=utf-8",
		"etag": "\"521d-NG9kXYguhfAYvWuI+thEJMtP2Zw\"",
		"mtime": "2026-12-08T20:00:35.570Z",
		"size": 21021,
		"path": "../public/assets/account-DaKCPf8R.js"
	},
	"/assets/community-PV4TdEiP.js": {
		"type": "text/javascript; charset=utf-8",
		"etag": "\"921-2Q9AaBcOmEDCabN6JL/LWv8eOYE\"",
		"mtime": "2026-12-08T20:00:35.574Z",
		"size": 2337,
		"path": "../public/assets/community-PV4TdEiP.js"
	},
	"/assets/IngredientSearch-BwMTaMY6.js": {
		"type": "text/javascript; charset=utf-8",
		"etag": "\"d81-hvuwe4bm2XwrLEDiDGyZyqsOero\"",
		"mtime": "2026-12-08T20:00:35.555Z",
		"size": 3457,
		"path": "../public/assets/IngredientSearch-BwMTaMY6.js"
	},
	"/assets/index-DQYv5zQB.js": {
		"type": "text/javascript; charset=utf-8",
		"etag": "\"553f0-q1GXd522QRPPKKNUi7aIN0WWa8Y\"",
		"mtime": "2026-12-08T20:00:35.553Z",
		"size": 349168,
		"path": "../public/assets/index-DQYv5zQB.js"
	},
	"/assets/kitchen-B4lxqyk0.js": {
		"type": "text/javascript; charset=utf-8",
		"etag": "\"c09-Ufqjo4K1Z4zlCoRC8XyqOSwSeGM\"",
		"mtime": "2026-12-08T20:00:35.576Z",
		"size": 3081,
		"path": "../public/assets/kitchen-B4lxqyk0.js"
	},
	"/assets/LanternLoader-BQDVI5G-.js": {
		"type": "text/javascript; charset=utf-8",
		"etag": "\"20f-FbCdt+HqSvN3X+k2ObVVIS79soM\"",
		"mtime": "2026-12-08T20:00:35.558Z",
		"size": 527,
		"path": "../public/assets/LanternLoader-BQDVI5G-.js"
	},
	"/assets/link-DGDyh-tQ.js": {
		"type": "text/javascript; charset=utf-8",
		"etag": "\"241d-RXw8YHbQi49E0+O243Z742gMQKE\"",
		"mtime": "2026-12-08T20:00:35.578Z",
		"size": 9245,
		"path": "../public/assets/link-DGDyh-tQ.js"
	},
	"/assets/Match-CwppAORy.js": {
		"type": "text/javascript; charset=utf-8",
		"etag": "\"117c-Vavc+BSgulx9xpM8y+KG1qJt6To\"",
		"mtime": "2026-12-08T20:00:35.561Z",
		"size": 4476,
		"path": "../public/assets/Match-CwppAORy.js"
	},
	"/assets/matchContext-CvbQVPR-.js": {
		"type": "text/javascript; charset=utf-8",
		"etag": "\"a0-BnhiO1XpIYKISU/f0jriV8AagoI\"",
		"mtime": "2026-12-08T20:00:35.579Z",
		"size": 160,
		"path": "../public/assets/matchContext-CvbQVPR-.js"
	},
	"/assets/PostCard-Cs2ZMJXO.js": {
		"type": "text/javascript; charset=utf-8",
		"etag": "\"4b8-skjN+61BVprDwwZfFOdLOSD8Dyc\"",
		"mtime": "2026-12-08T20:00:35.563Z",
		"size": 1208,
		"path": "../public/assets/PostCard-Cs2ZMJXO.js"
	},
	"/assets/preload-helper-BTm9XOtd.js": {
		"type": "text/javascript; charset=utf-8",
		"etag": "\"1627-g9YXQfyHdGZ9ZGgoWfkp93LAWDY\"",
		"mtime": "2026-12-08T20:00:35.581Z",
		"size": 5671,
		"path": "../public/assets/preload-helper-BTm9XOtd.js"
	},
	"/assets/recipe._id-BnQm_lV2.js": {
		"type": "text/javascript; charset=utf-8",
		"etag": "\"15c4-sh/asAX7shRbAeXpEF2YiD39u80\"",
		"mtime": "2026-12-08T20:00:35.582Z",
		"size": 5572,
		"path": "../public/assets/recipe._id-BnQm_lV2.js"
	},
	"/assets/RecipeSummaryCard-BHVFbpPp.js": {
		"type": "text/javascript; charset=utf-8",
		"etag": "\"3f4-w6QUVISq5mgEiAAw9oS5Cz1MAKw\"",
		"mtime": "2026-12-08T20:00:35.564Z",
		"size": 1012,
		"path": "../public/assets/RecipeSummaryCard-BHVFbpPp.js"
	},
	"/assets/route-BZ5yidpR.js": {
		"type": "text/javascript; charset=utf-8",
		"etag": "\"8b-8s3XEFhZ+SZwmxisZVYsXDc1Z8I\"",
		"mtime": "2026-12-08T20:00:35.584Z",
		"size": 139,
		"path": "../public/assets/route-BZ5yidpR.js"
	},
	"/assets/results-BFN19o7j.js": {
		"type": "text/javascript; charset=utf-8",
		"etag": "\"23e9-hr5gP3inObLSR7v49i4HvwSmQr0\"",
		"mtime": "2026-12-08T20:00:35.583Z",
		"size": 9193,
		"path": "../public/assets/results-BFN19o7j.js"
	},
	"/assets/routes-CW3O97U2.js": {
		"type": "text/javascript; charset=utf-8",
		"etag": "\"63c-s+cYQtyoz++ppsDGJ8SoxUs+0n4\"",
		"mtime": "2026-12-08T20:00:35.586Z",
		"size": 1596,
		"path": "../public/assets/routes-CW3O97U2.js"
	},
	"/assets/SaveButton-Dcj852jY.js": {
		"type": "text/javascript; charset=utf-8",
		"etag": "\"508-BBdlii2oQfoTU3I+q/i+I3XKTbQ\"",
		"mtime": "2026-12-08T20:00:35.569Z",
		"size": 1288,
		"path": "../public/assets/SaveButton-Dcj852jY.js"
	},
	"/assets/search-BiN1-6so.js": {
		"type": "text/javascript; charset=utf-8",
		"etag": "\"c8c-6JUUtCy0wyzeM6VdyTc0FJeR/8o\"",
		"mtime": "2026-12-08T20:00:35.587Z",
		"size": 3212,
		"path": "../public/assets/search-BiN1-6so.js"
	},
	"/assets/share-DQcRLx5F.js": {
		"type": "text/javascript; charset=utf-8",
		"etag": "\"131c-cFlwxmmh+HovFFTsqzdHCK6CiPA\"",
		"mtime": "2026-12-08T20:00:35.588Z",
		"size": 4892,
		"path": "../public/assets/share-DQcRLx5F.js"
	},
	"/assets/styles-DWfAoi8w.css": {
		"type": "text/css; charset=utf-8",
		"etag": "\"56c5-k/LWkDyQIgZNU/fzz3m16A6ZrFQ\"",
		"mtime": "2026-12-08T20:00:35.599Z",
		"size": 22213,
		"path": "../public/assets/styles-DWfAoi8w.css"
	},
	"/assets/useMutation-DAj9fSKM.js": {
		"type": "text/javascript; charset=utf-8",
		"etag": "\"27a2-ZEv3cTzwG3HLb+CGOZIaTyYBawc\"",
		"mtime": "2026-12-08T20:00:35.589Z",
		"size": 10146,
		"path": "../public/assets/useMutation-DAj9fSKM.js"
	},
	"/assets/useNavigate-C-Y4rKNu.js": {
		"type": "text/javascript; charset=utf-8",
		"etag": "\"bd-seFAmENZsFp/Fty4AOkCSURaQRo\"",
		"mtime": "2026-12-08T20:00:35.594Z",
		"size": 189,
		"path": "../public/assets/useNavigate-C-Y4rKNu.js"
	},
	"/assets/useRouter-BOAPZDg1.js": {
		"type": "text/javascript; charset=utf-8",
		"etag": "\"229c-q+MRbm7Q8Y/gJEgHL0SVvRyYkQo\"",
		"mtime": "2026-12-08T20:00:35.596Z",
		"size": 8860,
		"path": "../public/assets/useRouter-BOAPZDg1.js"
	},
	"/assets/useSelector-ZjBdAmQY.js": {
		"type": "text/javascript; charset=utf-8",
		"etag": "\"832-17W6Ckt6nCAQjbG1htZ/xJux5BE\"",
		"mtime": "2026-12-08T20:00:35.598Z",
		"size": 2098,
		"path": "../public/assets/useSelector-ZjBdAmQY.js"
	}
};
//#endregion
//#region #nitro/virtual/public-assets-node
function readAsset(id) {
	const serverDir = dirname(fileURLToPath(globalThis.__nitro_main__));
	return promises.readFile(resolve(serverDir, public_assets_data_default[id].path));
}
//#endregion
//#region #nitro/virtual/public-assets
var publicAssetBases = {};
function isPublicAssetURL(id = "") {
	if (public_assets_data_default[id]) return true;
	for (const base in publicAssetBases) if (id.startsWith(base)) return true;
	return false;
}
function getAsset(id) {
	return public_assets_data_default[id];
}
//#endregion
//#region node_modules/nitro/dist/runtime/internal/static.mjs
var METHODS = /* @__PURE__ */ new Set(["HEAD", "GET"]);
var EncodingMap = {
	gzip: ".gz",
	br: ".br",
	zstd: ".zst"
};
var static_default = defineHandler((event) => {
	if (event.req.method && !METHODS.has(event.req.method)) return;
	let id = decodePath(withLeadingSlash(withoutTrailingSlash(event.url.pathname)));
	let asset;
	const encodings = [...(event.req.headers.get("accept-encoding") || "").split(",").map((e) => EncodingMap[e.trim()]).filter(Boolean).sort(), ""];
	for (const encoding of encodings) for (const _id of [id + encoding, joinURL(id, "index.html" + encoding)]) {
		const _asset = getAsset(_id);
		if (_asset) {
			asset = _asset;
			id = _id;
			break;
		}
	}
	if (!asset) {
		if (isPublicAssetURL(id)) {
			event.res.headers.delete("Cache-Control");
			throw new HTTPError({ status: 404 });
		}
		return;
	}
	if (encodings.length > 1) event.res.headers.append("Vary", "Accept-Encoding");
	if (event.req.headers.get("if-none-match") === asset.etag) {
		event.res.status = 304;
		event.res.statusText = "Not Modified";
		return "";
	}
	const ifModifiedSinceH = event.req.headers.get("if-modified-since");
	const mtimeDate = new Date(asset.mtime);
	if (ifModifiedSinceH && asset.mtime && new Date(ifModifiedSinceH) >= mtimeDate) {
		event.res.status = 304;
		event.res.statusText = "Not Modified";
		return "";
	}
	if (asset.type) event.res.headers.set("Content-Type", asset.type);
	if (asset.etag && !event.res.headers.has("ETag")) event.res.headers.set("ETag", asset.etag);
	if (asset.mtime && !event.res.headers.has("Last-Modified")) event.res.headers.set("Last-Modified", mtimeDate.toUTCString());
	if (asset.encoding && !event.res.headers.has("Content-Encoding")) event.res.headers.set("Content-Encoding", asset.encoding);
	if (asset.size > 0 && !event.res.headers.has("Content-Length")) event.res.headers.set("Content-Length", asset.size.toString());
	return readAsset(id);
});
//#endregion
//#region #nitro/virtual/routing
var findRouteRules = /* @__PURE__ */ (() => {
	const $0 = [{
		name: "headers",
		route: "/assets/**",
		handler: headers,
		options: { "cache-control": "public, max-age=31536000, immutable" }
	}];
	return (m, p) => {
		let r = [];
		if (p.charCodeAt(p.length - 1) === 47) p = p.slice(0, -1) || "/";
		let s = p.split("/");
		if (s.length > 1) {
			if (s[1] === "assets") r.unshift({
				data: $0,
				params: { "_": s.slice(2).join("/") }
			});
		}
		return r;
	};
})();
var _lazy_9yLDp5 = defineLazyEventHandler(() => import("./_chunks/ssr-renderer.mjs"));
var findRoute = /* @__PURE__ */ (() => {
	const data = {
		route: "/**",
		handler: _lazy_9yLDp5
	};
	return ((_m, p) => {
		return {
			data,
			params: { "_": p.slice(1) }
		};
	});
})();
var globalMiddleware = [toEventHandler(static_default)].filter(Boolean);
//#endregion
//#region node_modules/nitro/dist/runtime/internal/error/prod.mjs
var errorHandler = (error, event) => {
	const res = defaultHandler(error, event);
	return new NodeResponse(typeof res.body === "string" ? res.body : JSON.stringify(res.body, null, 2), res);
};
function defaultHandler(error, event) {
	const unhandled = error.unhandled ?? !HTTPError.isError(error);
	const { status = 500, statusText = "" } = unhandled ? {} : error;
	if (status === 404) {
		const url = event.url || new URL(event.req.url);
		const baseURL = "/";
		if (/^\/[^/]/.test(baseURL) && !url.pathname.startsWith(baseURL)) return {
			status: 302,
			headers: new Headers({ location: `${baseURL}${url.pathname.slice(1)}${url.search}` })
		};
	}
	const headers = new Headers(unhandled ? {} : error.headers);
	headers.set("content-type", "application/json; charset=utf-8");
	return {
		status,
		statusText,
		headers,
		body: {
			error: true,
			...unhandled ? {
				status,
				unhandled: true
			} : typeof error.toJSON === "function" ? error.toJSON() : {
				status,
				statusText,
				message: error.message
			}
		}
	};
}
//#endregion
//#region #nitro/virtual/error-handler
var errorHandlers = [errorHandler];
async function error_handler_default(error, event) {
	for (const handler of errorHandlers) try {
		const response = await handler(error, event, { defaultHandler });
		if (response) return response;
	} catch (error) {
		console.error(error);
	}
}
//#endregion
//#region #nitro/virtual/app
function createNitroApp() {
	const captureError = (error, errorCtx) => {
		if (errorCtx?.event) {
			const errors = errorCtx.event.req.context?.nitro?.errors;
			if (errors) errors.push({
				error,
				context: errorCtx
			});
		}
	};
	const h3App = createH3App({ onError(error, event) {
		return error_handler_default(error, event);
	} });
	let appHandler = (req) => {
		req.context ||= {};
		req.context.nitro = req.context.nitro || { errors: [] };
		return h3App.fetch(req);
	};
	return {
		fetch: appHandler,
		h3: h3App,
		hooks: void 0,
		captureError
	};
}
function createH3App(config) {
	const h3App = new H3Core(config);
	h3App["~findRoute"] = (event) => findRoute(event.req.method, event.url.pathname);
	h3App["~middleware"].push(...globalMiddleware);
	h3App["~getMiddleware"] = (event, route) => {
		const pathname = event.url.pathname;
		const method = event.req.method;
		const middleware = [];
		const routeRules = getRouteRules(method, pathname);
		event.context.routeRules = routeRules?.routeRules;
		if (routeRules?.routeRuleMiddleware.length) middleware.push(...routeRules.routeRuleMiddleware);
		middleware.push(...h3App["~middleware"]);
		if (route?.data?.middleware?.length) middleware.push(...route.data.middleware);
		return middleware;
	};
	return h3App;
}
//#endregion
//#region node_modules/nitro/dist/runtime/internal/app.mjs
var APP_ID = "default";
function useNitroApp() {
	let instance = useNitroApp._instance;
	if (instance) return instance;
	instance = useNitroApp._instance = createNitroApp();
	globalThis.__nitro__ = globalThis.__nitro__ || {};
	globalThis.__nitro__[APP_ID] = instance;
	return instance;
}
function getRouteRules(method, pathname) {
	const m = findRouteRules(method, pathname);
	if (!m?.length) return { routeRuleMiddleware: [] };
	const routeRules = {};
	for (const layer of m) for (const rule of layer.data) {
		const currentRule = routeRules[rule.name];
		if (currentRule) {
			if (rule.options === false) {
				delete routeRules[rule.name];
				continue;
			}
			if (typeof currentRule.options === "object" && typeof rule.options === "object") currentRule.options = {
				...currentRule.options,
				...rule.options
			};
			else currentRule.options = rule.options;
			currentRule.route = rule.route;
			currentRule.params = {
				...currentRule.params,
				...layer.params
			};
		} else if (rule.options !== false) routeRules[rule.name] = {
			...rule,
			params: layer.params
		};
	}
	const middleware = [];
	const orderedRules = Object.values(routeRules).sort((a, b) => (a.handler?.order || 0) - (b.handler?.order || 0));
	for (const rule of orderedRules) {
		if (rule.options === false || !rule.handler) continue;
		middleware.push(rule.handler(rule));
	}
	return {
		routeRules,
		routeRuleMiddleware: middleware
	};
}
//#endregion
//#region node_modules/nitro/dist/runtime/internal/error/hooks.mjs
function _captureError(error, type) {
	console.error(`[${type}]`, error);
	useNitroApp().captureError?.(error, { tags: [type] });
}
function trapUnhandledErrors() {
	process.on("unhandledRejection", (error) => _captureError(error, "unhandledRejection"));
	process.on("uncaughtException", (error) => _captureError(error, "uncaughtException"));
}
//#endregion
//#region #nitro/virtual/tracing
var tracingSrvxPlugins = [];
//#endregion
//#region node_modules/nitro/dist/presets/node/runtime/node-server.mjs
var _parsedPort = Number.parseInt(process.env.NITRO_PORT ?? process.env.PORT ?? "");
var port = Number.isNaN(_parsedPort) ? 3e3 : _parsedPort;
var host = process.env.NITRO_HOST || process.env.HOST;
var cert = process.env.NITRO_SSL_CERT;
var key = process.env.NITRO_SSL_KEY;
var nitroApp = useNitroApp();
serve({
	port,
	hostname: host,
	tls: cert && key ? {
		cert,
		key
	} : void 0,
	fetch: nitroApp.fetch,
	plugins: [...tracingSrvxPlugins]
});
trapUnhandledErrors();
var node_server_default = {};
//#endregion
export { node_server_default as default };
