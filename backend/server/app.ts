import { createHash, randomBytes, randomUUID } from "node:crypto";
import express, { type NextFunction, type Request, type Response } from "express";
import { and, eq, gt, lt, ne } from "drizzle-orm";
import { dbConfigured, getDb, pingDb } from "./db.ts";
import { profiles, sessions, users } from "../drizzle/schema.ts";
import { ALL_RECIPES, canonicalsByAlias, recipesFor, type PantryProfile } from "./engine/index.ts";
import { suggestIngredients } from "./suggest.ts";
import { getCatalogRecipes, getRecipeById, searchIngredients, searchRecipes } from "./catalog.ts";
import {
  createPost,
  createRecipe,
  deleteOwnPost,
  deleteOwnRecipe,
  listCommunityRecipes,
  listPostsForRecipe,
  listRecentPosts,
  listSaved,
  listUserRecipes,
  recipeExists,
  saveRecipe,
  unsaveRecipe,
} from "./community.ts";
import {
  answerChallenge,
  beginSetup,
  CHALLENGE_LIFETIME_MS,
  checkSecondFactor,
  confirmSetup,
  createChallenge,
  disableMfa,
  mfaStatus,
} from "./mfa.ts";
import { hashPassword, verifyPassword } from "./passwords.ts";
import { describeError, fingerprint, logger } from "./logger.ts";
import { createRateLimiter } from "./rateLimit.ts";
import {
  LIMITS,
  parseExcludeList,
  parseIntParam,
  parseLogin,
  parseMfaCodeBody,
  parseMfaDisable,
  parsePost,
  parseProfile,
  parseQueryText,
  parseRecipeRequest,
  parseRecipeSubmission,
  parseRegistration,
  parseUuid,
} from "./validate.ts";

const sessionCookie = "thyme_session";
/** Half-finished MFA sign-in (password OK, code still owed). Only sent to /api/auth. */
const mfaCookie = "thyme_mfa";
const sessionLifetimeMs = 7 * 24 * 60 * 60 * 1000;

export interface AppConfig {
  /** Only NODE_ENV=development: demo header, detailed error messages. */
  isDev: boolean;
  /** Sets the Secure flag on the session cookie. Needs HTTPS in front of the app. */
  cookieSecure: boolean;
  /** Number of proxies in front of the API (ALBs, nginx) so req.ip is the real client. */
  trustProxyHops: number;
  rateLimitEnabled: boolean;
  authRateMax: number;
  authRateWindowMs: number;
  apiRateMax: number;
  /** Shared recipes + posts per IP per hour (spam control for the community features). */
  communityRateMax: number;
}

function toInt(value: string | undefined, fallback: number): number {
  const n = Number(value);
  return value !== undefined && Number.isInteger(n) && n >= 0 ? n : fallback;
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  const nodeEnv = env["NODE_ENV"];
  const isDev = nodeEnv === "development";
  const cookieSecure = env["COOKIE_SECURE"];
  return {
    isDev,
    cookieSecure:
      cookieSecure !== undefined ? cookieSecure === "true" : !isDev && nodeEnv !== "test",
    trustProxyHops: toInt(env["TRUST_PROXY_HOPS"], 1),
    rateLimitEnabled: env["RATE_LIMIT_DISABLED"] !== "true",
    authRateMax: toInt(env["AUTH_RATE_MAX"], 30),
    authRateWindowMs: toInt(env["AUTH_RATE_WINDOW_MINUTES"], 15) * 60_000,
    apiRateMax: toInt(env["API_RATE_MAX_PER_MINUTE"], 300),
    communityRateMax: toInt(env["COMMUNITY_RATE_MAX_PER_HOUR"], 60),
  };
}

type AuthenticatedRequest = Request & { userId?: string };

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

function readCookie(req: Request, name: string): string | undefined {
  const pair = req.headers.cookie
    ?.split(";")
    .map((item) => item.trim())
    .find((item) => item.startsWith(`${name}=`));
  if (!pair) return undefined;
  try {
    return decodeURIComponent(pair.slice(name.length + 1));
  } catch {
    return undefined; // malformed %-escape in the cookie: treat as signed out, not a 500
  }
}

async function sessionUserId(req: Request): Promise<string | undefined> {
  const token = readCookie(req, sessionCookie);
  if (!token) return undefined;
  const [session] = await getDb()
    .select({ userId: sessions.userId })
    .from(sessions)
    .where(and(eq(sessions.tokenHash, hashToken(token)), gt(sessions.expiresAt, new Date())))
    .limit(1);
  return session?.userId;
}

/** Remove expired session rows. Called at start-up and hourly. */
export async function purgeExpiredSessions(): Promise<number> {
  const removed = await getDb()
    .delete(sessions)
    .where(lt(sessions.expiresAt, new Date()))
    .returning({ tokenHash: sessions.tokenHash });
  return removed.length;
}

// Verifying against a throwaway hash when the email is unknown keeps login timing the same,
// so response time does not reveal which emails have accounts.
let dummyHash: Promise<string> | undefined;
const getDummyHash = () => (dummyHash ??= hashPassword("thyme-timing-equalizer"));

function pgCodeOf(error: unknown): string | undefined {
  const direct = (error as { code?: unknown } | null)?.code;
  const nested = (error as { cause?: { code?: unknown } } | null)?.cause?.code;
  const code = typeof nested === "string" ? nested : direct;
  return typeof code === "string" ? code : undefined;
}

export function createApp(config: AppConfig = loadConfig()) {
  const app = express();
  app.disable("x-powered-by");
  app.set("trust proxy", config.trustProxyHops);

  function setSessionCookie(res: Response, token: string): void {
    res.cookie(sessionCookie, token, {
      httpOnly: true,
      secure: config.cookieSecure,
      sameSite: "strict",
      path: "/",
      maxAge: sessionLifetimeMs,
    });
  }

  function badRequest(res: Response, message: string): void {
    res.status(400).json({ error: message });
  }

  // ---- request id, access log, security headers --------------------------------------------
  app.use((req, res, next) => {
    const requestId = randomUUID();
    res.locals["requestId"] = requestId;
    res.setHeader("X-Request-Id", requestId);
    const started = process.hrtime.bigint();
    res.on("finish", () => {
      const path = req.originalUrl.split("?")[0] ?? "";
      if (path === "/api/health" && res.statusCode < 400) return; // keep ALB health checks out of the logs
      logger.info("http_request", {
        requestId,
        method: req.method,
        path,
        status: res.statusCode,
        ms: Number((process.hrtime.bigint() - started) / 1_000_000n),
        ip: req.ip,
        userId: res.locals["userId"],
      });
    });
    next();
  });

  app.use("/api", (req, res, next) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("X-Frame-Options", "DENY");
    res.setHeader("Referrer-Policy", "no-referrer");
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("Content-Security-Policy", "default-src 'none'; frame-ancestors 'none'");
    if (req.secure)
      res.setHeader("Strict-Transport-Security", "max-age=15552000; includeSubDomains");
    next();
  });

  app.use(express.json({ limit: "32kb", type: "application/json" }));

  // ---- CSRF: browsers must send the API's own origin on state-changing requests --------------
  app.use("/api", (req, res, next): void => {
    if (["POST", "PUT", "PATCH", "DELETE"].includes(req.method)) {
      const origin = req.get("origin");
      if (origin) {
        let originHost: string | undefined;
        try {
          originHost = new URL(origin).host;
        } catch {
          originHost = undefined; // e.g. "Origin: null"
        }
        const forwardedHost = req.get("x-forwarded-host")?.split(",")[0]?.trim();
        if (!originHost || (originHost !== req.get("host") && originHost !== forwardedHost)) {
          logger.warn("csrf_rejected", {
            origin: origin.slice(0, 100),
            path: req.path,
            ip: req.ip,
          });
          res.status(403).json({ error: "Cross-origin request rejected." });
          return;
        }
      }
    }
    next();
  });

  // ---- health (ALB target group check) -------------------------------------------------------
  app.get("/api/health", async (req, res) => {
    if (req.query["deep"] === "1") {
      try {
        await pingDb();
      } catch (error) {
        logger.error("health_db_failed", describeError(error));
        res.status(503).json({ ok: false, db: "down" });
        return;
      }
      res.json({ ok: true, db: "up" });
      return;
    }
    res.json({ ok: true });
  });

  // ---- rate limiting -------------------------------------------------------------------------
  const passThrough = (_req: Request, _res: Response, next: NextFunction) => next();
  const apiLimiter = config.rateLimitEnabled
    ? createRateLimiter({ name: "api", windowMs: 60_000, max: config.apiRateMax })
    : passThrough;
  const loginLimiter = config.rateLimitEnabled
    ? createRateLimiter({
        name: "login",
        windowMs: config.authRateWindowMs,
        max: config.authRateMax,
      })
    : passThrough;
  const registerLimiter = config.rateLimitEnabled
    ? createRateLimiter({
        name: "register",
        windowMs: config.authRateWindowMs,
        max: config.authRateMax,
      })
    : passThrough;
  const communityLimiter = config.rateLimitEnabled
    ? createRateLimiter({
        name: "community",
        windowMs: 60 * 60_000,
        max: config.communityRateMax,
      })
    : passThrough;
  app.use("/api", apiLimiter);

  async function requireAuth(req: Request, res: Response, next: NextFunction): Promise<void> {
    const userId = await sessionUserId(req);
    if (!userId) {
      res.status(401).json({ error: "Please sign in." });
      return;
    }
    (req as AuthenticatedRequest).userId = userId;
    res.locals["userId"] = userId;
    next();
  }

  /** Saved recipes and community content live only in PostgreSQL (no JSON demo fallback). */
  function requireDb(_req: Request, res: Response, next: NextFunction): void {
    if (!dbConfigured()) {
      res.status(503).json({
        error: "This feature needs the database. Locally, run `npm run db:setup` and set .env.",
      });
      return;
    }
    next();
  }

  /** Signed-in user id when there is one, without requiring sign-in. */
  async function optionalUserId(req: Request): Promise<string | undefined> {
    return dbConfigured() ? sessionUserId(req) : undefined;
  }

  function recipeIdParam(res: Response, value: unknown): number | undefined {
    const id = parseIntParam(value, "id", { min: 1, max: 1_000_000_000, fallback: 0 });
    if (!id.ok || id.value === 0) {
      badRequest(res, "Recipe id must be a number.");
      return undefined;
    }
    return id.value;
  }

  // ---- authentication ------------------------------------------------------------------------
  app.get("/api/auth/session", async (req, res) => {
    const userId = await sessionUserId(req);
    if (!userId) {
      res.json({ user: null });
      return;
    }
    const [user] = await getDb()
      .select({ id: users.id, email: users.email, totpEnabledAt: users.totpEnabledAt })
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);
    res.json({
      user: user
        ? { id: user.id, email: user.email, mfaEnabled: user.totpEnabledAt !== null }
        : null,
    });
  });

  app.post("/api/auth/register", registerLimiter, async (req, res): Promise<void> => {
    const input = parseRegistration(req.body);
    if (!input.ok) {
      logger.info("register_invalid", { ip: req.ip, reason: input.error });
      badRequest(res, input.error);
      return;
    }
    const { email, password } = input.value;

    const passwordHash = await hashPassword(password);
    const created = await getDb().transaction(async (tx) => {
      const [user] = await tx
        .insert(users)
        .values({ email, passwordHash })
        .onConflictDoNothing()
        .returning({ id: users.id, email: users.email });
      if (!user) return null;
      await tx.insert(profiles).values({ userId: user.id });
      const token = randomBytes(32).toString("base64url");
      await tx.insert(sessions).values({
        tokenHash: hashToken(token),
        userId: user.id,
        expiresAt: new Date(Date.now() + sessionLifetimeMs),
      });
      return { user, token };
    });

    if (!created) {
      logger.info("register_conflict", { ip: req.ip, emailFp: fingerprint(email) });
      res.status(409).json({ error: "An account with that email already exists." });
      return;
    }
    logger.info("register_success", { userId: created.user.id, ip: req.ip });
    res.locals["userId"] = created.user.id;
    setSessionCookie(res, created.token);
    res.status(201).json({ user: created.user });
  });

  app.post("/api/auth/login", loginLimiter, async (req, res): Promise<void> => {
    const input = parseLogin(req.body);
    if (!input.ok) {
      logger.info("login_invalid", { ip: req.ip, reason: input.error });
      badRequest(res, input.error);
      return;
    }
    const { email, password } = input.value;

    const [user] = await getDb().select().from(users).where(eq(users.email, email)).limit(1);
    const valid = await verifyPassword(password, user?.passwordHash ?? (await getDummyHash()));
    if (!user || !valid) {
      logger.warn("login_failed", { ip: req.ip, emailFp: fingerprint(email) });
      res.status(401).json({ error: "Wrong email or password." });
      return;
    }

    if (user.totpEnabledAt) {
      // Password is right but MFA is on: no session yet, only a 5-minute challenge.
      const challenge = await createChallenge(user.id);
      res.cookie(mfaCookie, challenge, {
        httpOnly: true,
        secure: config.cookieSecure,
        sameSite: "strict",
        path: "/api/auth",
        maxAge: CHALLENGE_LIFETIME_MS,
      });
      logger.info("login_mfa_required", { userId: user.id, ip: req.ip });
      res.json({ mfaRequired: true });
      return;
    }

    await startSession(res, user.id);
    logger.info("login_success", { userId: user.id, ip: req.ip, mfa: false });
    res.json({ user: { id: user.id, email: user.email } });
  });

  async function startSession(res: Response, userId: string): Promise<void> {
    const token = randomBytes(32).toString("base64url");
    await getDb()
      .insert(sessions)
      .values({
        tokenHash: hashToken(token),
        userId,
        expiresAt: new Date(Date.now() + sessionLifetimeMs),
      });
    res.locals["userId"] = userId;
    setSessionCookie(res, token);
  }

  function clearMfaCookie(res: Response): void {
    res.clearCookie(mfaCookie, {
      httpOnly: true,
      secure: config.cookieSecure,
      sameSite: "strict",
      path: "/api/auth",
    });
  }

  // ---- multi-factor authentication -----------------------------------------------------------
  /** Second sign-in step: the code for the challenge set by /api/auth/login. */
  app.post("/api/auth/mfa/verify", loginLimiter, async (req, res): Promise<void> => {
    const input = parseMfaCodeBody(req.body);
    if (!input.ok) return void badRequest(res, input.error);
    const token = readCookie(req, mfaCookie);
    if (!token) {
      res.status(401).json({ error: "Your sign-in expired. Enter your password again." });
      return;
    }
    const result = await answerChallenge(token, input.value);
    if (!result.ok) {
      if (result.reason === "wrong-code") {
        logger.warn("mfa_failed", { userId: result.userId, ip: req.ip });
        res.status(401).json({ error: "That code didn't work. Check your app and try again." });
        return;
      }
      logger.warn(result.reason === "locked" ? "mfa_locked" : "mfa_expired", {
        userId: result.userId,
        ip: req.ip,
      });
      clearMfaCookie(res);
      res.status(401).json({
        error:
          result.reason === "locked"
            ? "Too many wrong codes. Enter your password again."
            : "Your sign-in expired. Enter your password again.",
        restart: true,
      });
      return;
    }

    clearMfaCookie(res);
    await startSession(res, result.userId);
    logger.info("login_success", { userId: result.userId, ip: req.ip, mfa: result.method });
    const [user] = await getDb()
      .select({ id: users.id, email: users.email })
      .from(users)
      .where(eq(users.id, result.userId))
      .limit(1);
    res.json({ user });
  });

  app.get("/api/auth/mfa", requireDb, requireAuth, async (req, res) => {
    res.json(await mfaStatus((req as AuthenticatedRequest).userId!));
  });

  /** Turning MFA on, step 1: a new secret to put in the authenticator app. */
  app.post("/api/auth/mfa/setup", requireDb, requireAuth, async (req, res): Promise<void> => {
    const userId = (req as AuthenticatedRequest).userId!;
    const [user] = await getDb()
      .select({ email: users.email })
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);
    const setup = await beginSetup(userId, user?.email ?? "account");
    if (setup === "already-enabled") {
      res.status(409).json({ error: "Two-factor authentication is already on." });
      return;
    }
    logger.info("mfa_setup_started", { userId });
    res.json(setup);
  });

  /** Turning MFA on, step 2: prove the app works; returns one-time recovery codes. */
  app.post(
    "/api/auth/mfa/enable",
    requireDb,
    loginLimiter,
    requireAuth,
    async (req, res): Promise<void> => {
      const input = parseMfaCodeBody(req.body);
      if (!input.ok) return void badRequest(res, input.error);
      if (input.value.kind !== "totp") {
        return void badRequest(res, "Enter the 6-digit code from your authenticator app.");
      }
      const userId = (req as AuthenticatedRequest).userId!;
      const recoveryCodes = await confirmSetup(userId, input.value.code);
      if (!recoveryCodes) {
        logger.warn("mfa_enable_failed", { userId, ip: req.ip });
        res
          .status(400)
          .json({ error: "That code didn't match. Check the setup key and try again." });
        return;
      }
      // Sign out every other device: from now on they would need the second factor.
      const current = readCookie(req, sessionCookie);
      await getDb()
        .delete(sessions)
        .where(and(eq(sessions.userId, userId), ne(sessions.tokenHash, hashToken(current ?? ""))));
      logger.info("mfa_enabled", { userId, ip: req.ip });
      res.json({ enabled: true, recoveryCodes });
    },
  );

  app.post(
    "/api/auth/mfa/disable",
    requireDb,
    loginLimiter,
    requireAuth,
    async (req, res): Promise<void> => {
      const input = parseMfaDisable(req.body);
      if (!input.ok) return void badRequest(res, input.error);
      const userId = (req as AuthenticatedRequest).userId!;
      const [user] = await getDb()
        .select({ passwordHash: users.passwordHash, enabledAt: users.totpEnabledAt })
        .from(users)
        .where(eq(users.id, userId))
        .limit(1);
      if (!user?.enabledAt) {
        res.status(409).json({ error: "Two-factor authentication is already off." });
        return;
      }
      const passwordOk = await verifyPassword(input.value.password, user.passwordHash);
      const codeOk = passwordOk && (await checkSecondFactor(userId, input.value.code)) !== null;
      if (!passwordOk || !codeOk) {
        logger.warn("mfa_disable_failed", { userId, ip: req.ip });
        res.status(401).json({ error: "Wrong password or code." });
        return;
      }
      await disableMfa(userId);
      logger.info("mfa_disabled", { userId, ip: req.ip });
      res.json({ enabled: false });
    },
  );

  app.post("/api/auth/logout", async (req, res) => {
    const token = readCookie(req, sessionCookie);
    if (token) {
      await getDb()
        .delete(sessions)
        .where(eq(sessions.tokenHash, hashToken(token)));
    }
    res.clearCookie(sessionCookie, {
      httpOnly: true,
      secure: config.cookieSecure,
      sameSite: "strict",
      path: "/",
    });
    res.json({ ok: true });
  });

  // ---- catalog lookup / search (PostgreSQL-backed) -------------------------------------------
  // Falls back to the bundled JSON files only for a local run with no database configured.
  const jsonFallback = () => config.isDev && !dbConfigured();

  app.get("/api/pantry", async (req, res) => {
    const q = parseQueryText(req.query["q"], "q", LIMITS.searchText);
    const exclude = parseExcludeList(req.query["exclude"]);
    if (!q.ok) return void badRequest(res, q.error);
    if (!exclude.ok) return void badRequest(res, exclude.error);
    if (!q.value) {
      res.json({ suggestions: [], ambiguous: false });
      return;
    }
    if (jsonFallback()) {
      res.json({
        suggestions: suggestIngredients(q.value, new Set(exclude.value)),
        ambiguous: (canonicalsByAlias.get(q.value.toLowerCase())?.length ?? 0) > 1,
      });
      return;
    }
    res.json(await searchIngredients(q.value, exclude.value));
  });

  app.get("/api/recipes/search", async (req, res) => {
    const q = parseQueryText(req.query["q"], "q", LIMITS.searchText);
    const category = parseQueryText(req.query["category"], "category", LIMITS.filterText);
    const cuisine = parseQueryText(req.query["cuisine"], "cuisine", LIMITS.filterText);
    const tag = parseQueryText(req.query["tag"], "tag", LIMITS.filterText);
    const limit = parseIntParam(req.query["limit"], "limit", {
      min: 1,
      max: LIMITS.searchLimitMax,
      fallback: 20,
    });
    const offset = parseIntParam(req.query["offset"], "offset", {
      min: 0,
      max: LIMITS.searchOffsetMax,
      fallback: 0,
    });
    for (const part of [q, category, cuisine, tag, limit, offset]) {
      if (!part.ok) return void badRequest(res, part.error);
    }
    if (!q.ok || !category.ok || !cuisine.ok || !tag.ok || !limit.ok || !offset.ok) return;

    const found = await searchRecipes({
      q: q.value,
      category: category.value,
      cuisine: cuisine.value,
      tag: tag.value,
      limit: limit.value,
      offset: offset.value,
    });
    res.json({ ...found, limit: limit.value, offset: offset.value });
  });

  app.get("/api/recipes/:id", async (req, res) => {
    const id = parseIntParam(req.params["id"], "id", { min: 1, max: 1_000_000_000, fallback: 0 });
    if (!id.ok || id.value === 0) return void badRequest(res, "Recipe id must be a number.");
    const recipe = jsonFallback()
      ? (ALL_RECIPES.find((r) => r.id === id.value) ?? null)
      : await getRecipeById(id.value);
    if (!recipe) {
      res.status(404).json({ error: "Recipe not found." });
      return;
    }
    res.json({ recipe });
  });

  // ---- profile -------------------------------------------------------------------------------
  app.get("/api/profile", requireAuth, async (req, res) => {
    const userId = (req as AuthenticatedRequest).userId!;
    const [profile] = await getDb()
      .select()
      .from(profiles)
      .where(eq(profiles.userId, userId))
      .limit(1);
    res.json({ profile: profile ?? null });
  });

  app.put("/api/profile", requireAuth, async (req, res): Promise<void> => {
    const input = parseProfile(req.body);
    if (!input.ok) return void badRequest(res, input.error);

    const userId = (req as AuthenticatedRequest).userId!;
    const values = input.value;
    const [profile] = await getDb()
      .insert(profiles)
      .values({ userId, ...values })
      .onConflictDoUpdate({
        target: profiles.userId,
        set: { ...values, updatedAt: new Date() },
      })
      .returning();
    res.json({ profile });
  });

  // ---- recipe matching -----------------------------------------------------------------------
  app.post("/api/recipes", async (req, res): Promise<void> => {
    const demo = config.isDev && req.get("x-thyme-demo") === "true";
    const userId = demo ? undefined : await sessionUserId(req);
    if (!userId && !demo) {
      res.status(401).json({ error: "Please sign in." });
      return;
    }
    if (userId) res.locals["userId"] = userId;

    const input = parseRecipeRequest(req.body);
    if (!input.ok) return void badRequest(res, input.error);
    const { pantry, servings } = input.value;

    const [profile] = userId
      ? await getDb().select().from(profiles).where(eq(profiles.userId, userId)).limit(1)
      : [];
    const preferences: PantryProfile = {
      restrictions: profile?.restrictions ?? [],
      also_avoid: profile?.alsoAvoid ?? null,
      likes: profile?.likes ?? null,
      dislikes: profile?.dislikes ?? null,
      cuisines: profile?.cuisines ?? null,
      budget: profile?.budget == null ? null : Number(profile.budget),
    };
    const catalog = jsonFallback() ? ALL_RECIPES : await getCatalogRecipes();
    res.json({ results: recipesFor(preferences, pantry, servings, catalog), profile: preferences });
  });

  // ---- saved recipes ("My Kitchen") ----------------------------------------------------------
  app.get("/api/me/saved", requireDb, requireAuth, async (req, res) => {
    const userId = (req as AuthenticatedRequest).userId!;
    res.json({ recipes: await listSaved(userId) });
  });

  app.put("/api/me/saved/:id", requireDb, requireAuth, async (req, res): Promise<void> => {
    const id = recipeIdParam(res, req.params["id"]);
    if (id === undefined) return;
    if (!(await recipeExists(id))) {
      res.status(404).json({ error: "Recipe not found." });
      return;
    }
    await saveRecipe((req as AuthenticatedRequest).userId!, id);
    res.json({ saved: true });
  });

  app.delete("/api/me/saved/:id", requireDb, requireAuth, async (req, res): Promise<void> => {
    const id = recipeIdParam(res, req.params["id"]);
    if (id === undefined) return;
    await unsaveRecipe((req as AuthenticatedRequest).userId!, id);
    res.json({ saved: false });
  });

  // ---- recipes shared by users ---------------------------------------------------------------
  app.get("/api/me/recipes", requireDb, requireAuth, async (req, res) => {
    res.json({ recipes: await listUserRecipes((req as AuthenticatedRequest).userId!) });
  });

  app.post(
    "/api/community/recipes",
    requireDb,
    communityLimiter,
    requireAuth,
    async (req, res): Promise<void> => {
      const input = parseRecipeSubmission(req.body);
      if (!input.ok) return void badRequest(res, input.error);
      const userId = (req as AuthenticatedRequest).userId!;
      const id = await createRecipe(userId, input.value);
      logger.info("recipe_shared", { userId, recipeId: id });
      res.status(201).json({ id });
    },
  );

  app.delete(
    "/api/community/recipes/:id",
    requireDb,
    requireAuth,
    async (req, res): Promise<void> => {
      const id = recipeIdParam(res, req.params["id"]);
      if (id === undefined) return;
      const userId = (req as AuthenticatedRequest).userId!;
      if (!(await deleteOwnRecipe(userId, id))) {
        // Same answer for "missing" and "someone else's", so ids of other users' recipes leak nothing.
        res.status(404).json({ error: "Recipe not found." });
        return;
      }
      logger.info("recipe_deleted", { userId, recipeId: id });
      res.json({ ok: true });
    },
  );

  app.get("/api/community", requireDb, async (req, res) => {
    const viewer = await optionalUserId(req);
    const [recipes, posts] = await Promise.all([
      listCommunityRecipes(24),
      listRecentPosts(30, viewer),
    ]);
    res.json({ recipes, posts });
  });

  // ---- "I made this" posts -------------------------------------------------------------------
  app.get("/api/recipes/:id/posts", requireDb, async (req, res): Promise<void> => {
    const id = recipeIdParam(res, req.params["id"]);
    if (id === undefined) return;
    res.json({ posts: await listPostsForRecipe(id, await optionalUserId(req)) });
  });

  app.post(
    "/api/recipes/:id/posts",
    requireDb,
    communityLimiter,
    requireAuth,
    async (req, res): Promise<void> => {
      const id = recipeIdParam(res, req.params["id"]);
      if (id === undefined) return;
      const input = parsePost(req.body);
      if (!input.ok) return void badRequest(res, input.error);
      if (!(await recipeExists(id))) {
        res.status(404).json({ error: "Recipe not found." });
        return;
      }
      const userId = (req as AuthenticatedRequest).userId!;
      const postId = await createPost(userId, id, input.value);
      logger.info("post_created", { userId, recipeId: id, postId });
      res.status(201).json({ id: postId });
    },
  );

  app.delete("/api/posts/:id", requireDb, requireAuth, async (req, res): Promise<void> => {
    const postId = parseUuid(req.params["id"], "Post id");
    if (!postId.ok) return void badRequest(res, postId.error);
    const userId = (req as AuthenticatedRequest).userId!;
    if (!(await deleteOwnPost(userId, postId.value))) {
      res.status(404).json({ error: "Post not found." });
      return;
    }
    logger.info("post_deleted", { userId, postId: postId.value });
    res.json({ ok: true });
  });

  // ---- unknown routes and errors -------------------------------------------------------------
  app.use("/api", (_req, res) => {
    res.status(404).json({ error: "Not found." });
  });

  app.use((error: unknown, req: Request, res: Response, _next: NextFunction): void => {
    const type = (error as { type?: unknown } | null)?.type;
    const status = (error as { status?: unknown } | null)?.status;
    const pgCode = pgCodeOf(error);

    if (type === "entity.parse.failed") {
      res.status(400).json({ error: "Request body must be valid JSON." });
      return;
    }
    if (type === "entity.too.large") {
      res.status(413).json({ error: "Request body is too large." });
      return;
    }
    if (typeof status === "number" && status >= 400 && status < 500) {
      res.status(status).json({ error: "Bad request." });
      return;
    }
    if (pgCode === "23505") {
      res.status(409).json({ error: "An account with that email already exists." });
      return;
    }
    if (pgCode === "22001" || pgCode === "22003" || pgCode === "22P02") {
      badRequest(res, "One of the values is invalid or too long.");
      return;
    }

    logger.error("unhandled_error", {
      requestId: res.locals["requestId"],
      method: req.method,
      path: req.originalUrl.split("?")[0],
      ...describeError(error),
    });
    const message =
      config.isDev && error instanceof Error
        ? (error.message.split("\n")[0] ?? "Error")
        : "The server couldn't complete your request.";
    res.status(500).json({ error: message });
  });

  return app;
}
