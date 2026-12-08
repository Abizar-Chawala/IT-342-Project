// @vitest-environment node
import "./env.ts"; // loads .env (database settings) when present
import http, { type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { sql } from "drizzle-orm";
import { createApp, type AppConfig } from "./app.ts";
import { closeDb, getDb } from "./db.ts";
import { seedCatalog } from "./seed.ts";
import { generateTotpSecret, totpCode } from "./totp.ts";

process.env["LOG_LEVEL"] = "silent";

const config: AppConfig = {
  isDev: false,
  cookieSecure: false,
  trustProxyHops: 1,
  rateLimitEnabled: false,
  authRateMax: 30,
  authRateWindowMs: 15 * 60_000,
  apiRateMax: 300,
  communityRateMax: 60,
};
const hasDb = ["RDS_HOSTNAME", "RDS_USERNAME", "RDS_PASSWORD", "RDS_DB_NAME", "RDS_PORT"].every(
  (name) => Boolean(process.env[name]),
);

interface Reply {
  status: number;
  headers: http.IncomingHttpHeaders;
  text: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  json: any;
}

function listen(app: ReturnType<typeof createApp>): Promise<Server> {
  return new Promise((resolve) => {
    const server = app.listen(0, "127.0.0.1", () => resolve(server));
  });
}

function request(
  server: Server,
  method: string,
  path: string,
  { body, headers = {} }: { body?: string | object; headers?: Record<string, string> } = {},
): Promise<Reply> {
  const payload =
    body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body);
  return new Promise((resolve, reject) => {
    const req = http.request(
      {
        host: "127.0.0.1",
        port: (server.address() as AddressInfo).port,
        method,
        path,
        headers: {
          ...(payload !== undefined ? { "content-type": "application/json" } : {}),
          ...headers,
        },
      },
      (res) => {
        let text = "";
        res.on("data", (chunk) => (text += chunk));
        res.on("end", () => {
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          let json: any;
          try {
            json = JSON.parse(text);
          } catch {
            json = undefined;
          }
          resolve({ status: res.statusCode ?? 0, headers: res.headers, text, json });
        });
      },
    );
    req.on("error", reject);
    if (payload !== undefined) req.write(payload);
    req.end();
  });
}

describe("API security without a database", () => {
  let server: Server;
  beforeAll(async () => {
    server = await listen(createApp(config));
  });
  afterAll(() => new Promise<void>((resolve) => server.close(() => resolve())));

  it("answers the health check and sends hardening headers", async () => {
    const res = await request(server, "GET", "/api/health");
    expect(res.status).toBe(200);
    expect(res.headers["x-content-type-options"]).toBe("nosniff");
    expect(res.headers["x-frame-options"]).toBe("DENY");
    expect(res.headers["cache-control"]).toBe("no-store");
    expect(res.headers["content-security-policy"]).toContain("default-src 'none'");
    expect(res.headers["x-powered-by"]).toBeUndefined();
    expect(res.headers["x-request-id"]).toBeTruthy();
  });

  it("rejects malformed JSON, oversized bodies and wrong content types with 4xx", async () => {
    expect((await request(server, "POST", "/api/auth/login", { body: "{not json" })).status).toBe(
      400,
    );
    expect(
      (await request(server, "POST", "/api/auth/login", { body: { a: "x".repeat(40_000) } }))
        .status,
    ).toBe(413);
    const form = await request(server, "POST", "/api/auth/login", {
      body: "email=a&password=b",
      headers: { "content-type": "application/x-www-form-urlencoded" },
    });
    expect(form.status).toBe(400);
  });

  it("rejects injection-shaped credentials before any database call", async () => {
    const payloads = [
      { email: "' OR 1=1 --", password: "x" },
      { email: { $ne: null }, password: { $ne: null } },
      { email: ["a@b.co"], password: "x" },
      { email: `${"a".repeat(400)}@x.com`, password: "x" },
    ];
    for (const body of payloads) {
      const res = await request(server, "POST", "/api/auth/login", { body });
      expect(res.status).toBe(400);
    }
    const reg = await request(server, "POST", "/api/auth/register", {
      body: { email: "a@b.co", password: "short" },
    });
    expect(reg.status).toBe(400);
  });

  it("rejects cross-origin state-changing requests", async () => {
    for (const origin of ["https://evil.example", "null"]) {
      const res = await request(server, "POST", "/api/auth/login", {
        body: { email: "a@b.co", password: "x" },
        headers: { origin },
      });
      expect(res.status).toBe(403);
    }
  });

  it("requires sign-in for the recipe matcher and returns JSON 404s", async () => {
    expect(
      (await request(server, "POST", "/api/recipes", { body: { pantry: ["rice"], servings: 2 } }))
        .status,
    ).toBe(401);
    const missing = await request(server, "GET", "/api/nope");
    expect(missing.status).toBe(404);
    expect(missing.json).toEqual({ error: "Not found." });
  });

  it("treats a malformed session cookie as signed out instead of crashing", async () => {
    const res = await request(server, "POST", "/api/recipes", {
      body: { pantry: ["rice"], servings: 2 },
      headers: { cookie: "thyme_session=%E0%A4%A" },
    });
    expect(res.status).toBe(401);
  });

  it("never turns query-string brackets into objects (Express 5 simple parser)", async () => {
    const res = await request(server, "GET", "/api/pantry?q[$ne]=x");
    expect(res.status).toBe(200);
    expect(res.json).toEqual({ suggestions: [], ambiguous: false });
  });

  it("validates search parameters before touching the database", async () => {
    for (const path of [
      "/api/recipes/search?limit=1000",
      "/api/recipes/search?limit=1;DROP%20TABLE%20recipes",
      "/api/recipes/search?offset=-1",
      `/api/recipes/search?q=${"a".repeat(500)}`,
      "/api/recipes/1%20OR%201=1",
      "/api/pantry?q=a&q=b",
    ]) {
      expect((await request(server, "GET", path)).status, path).toBe(400);
    }
  });
});

describe("community endpoints without a database", () => {
  let server: Server;
  beforeAll(async () => {
    server = await listen(createApp(config));
  });
  afterAll(() => new Promise<void>((resolve) => server.close(() => resolve())));

  it.skipIf(hasDb)(
    "answers 503 instead of crashing when PostgreSQL is not configured",
    async () => {
      for (const [method, path] of [
        ["GET", "/api/community"],
        ["GET", "/api/me/saved"],
        ["PUT", "/api/me/saved/1"],
        ["POST", "/api/community/recipes"],
        ["GET", "/api/recipes/1/posts"],
        ["DELETE", "/api/posts/0b6e1f2a-3c4d-4e5f-8a9b-0c1d2e3f4a5b"],
      ] as const) {
        const res = await request(server, method, path);
        expect(res.status, `${method} ${path}`).toBe(503);
      }
    },
  );

  it("rejects MFA verification without a pending sign-in or with a malformed code", async () => {
    expect(
      (await request(server, "POST", "/api/auth/mfa/verify", { body: { code: "123456" } })).status,
    ).toBe(401);
    expect(
      (await request(server, "POST", "/api/auth/mfa/verify", { body: { code: "' OR 1=1--" } }))
        .status,
    ).toBe(400);
    expect((await request(server, "POST", "/api/auth/mfa/setup")).status).toBe(hasDb ? 401 : 503);
  });

  it("blocks cross-origin writes to the community endpoints", async () => {
    const res = await request(server, "POST", "/api/community/recipes", {
      body: { title: "Spam" },
      headers: { origin: "https://evil.example" },
    });
    expect(res.status).toBe(403);
  });
});

describe.skipIf(!hasDb)("multi-factor authentication with PostgreSQL", () => {
  let server: Server;
  const email = `mfa-${randomUUID()}@example.test`;
  const password = "A-long-test-password1!";
  const cookieOf = (res: Reply, name: string) =>
    (res.headers["set-cookie"] ?? []).find((c) => c.startsWith(`${name}=`))?.split(";")[0] ?? "";

  beforeAll(async () => {
    server = await listen(createApp(config));
  });
  afterAll(async () => {
    await getDb().execute(sql`DELETE FROM users WHERE email = ${email}`);
    await new Promise<void>((resolve) => server.close(() => resolve()));
  });

  it("enables TOTP, then requires a code (or recovery code) to sign in", async () => {
    const reg = await request(server, "POST", "/api/auth/register", { body: { email, password } });
    const cookie = cookieOf(reg, "thyme_session");
    const otherDevice = cookieOf(
      await request(server, "POST", "/api/auth/login", { body: { email, password } }),
      "thyme_session",
    );

    const setup = await request(server, "POST", "/api/auth/mfa/setup", { headers: { cookie } });
    expect(setup.status).toBe(200);
    const secret = setup.json.secret as string;
    expect(secret).toMatch(/^[A-Z2-7]{32}$/);
    expect(setup.json.uri).toContain("otpauth://totp/");

    // With MFA_ENCRYPTION_KEY set (production), the secret is stored AES-256-GCM encrypted.
    const stored = (await getDb().execute(
      sql`SELECT totp_secret FROM users WHERE email = ${email}`,
    )) as unknown as { totp_secret: string }[];
    if (process.env["MFA_ENCRYPTION_KEY"]) expect(stored[0]?.totp_secret).not.toContain(secret);
    expect(
      stored[0]?.totp_secret.startsWith(process.env["MFA_ENCRYPTION_KEY"] ? "v1:" : "plain:"),
    ).toBe(true);

    expect(
      (
        await request(server, "POST", "/api/auth/mfa/enable", {
          headers: { cookie },
          body: { code: totpCode(generateTotpSecret()) },
        })
      ).status,
    ).toBe(400);
    const enable = await request(server, "POST", "/api/auth/mfa/enable", {
      headers: { cookie },
      body: { code: totpCode(secret) },
    });
    expect(enable.status).toBe(200);
    const recoveryCodes = enable.json.recoveryCodes as string[];
    expect(recoveryCodes).toHaveLength(8);
    expect((await request(server, "GET", "/api/auth/mfa", { headers: { cookie } })).json).toEqual({
      enabled: true,
      recoveryCodesLeft: 8,
    });
    // Enabling MFA signs out other devices but keeps this one.
    expect(
      (await request(server, "GET", "/api/auth/session", { headers: { cookie: otherDevice } })).json
        .user,
    ).toBeNull();
    expect(
      (await request(server, "GET", "/api/auth/session", { headers: { cookie } })).json.user
        .mfaEnabled,
    ).toBe(true);

    // Password alone no longer creates a session.
    const login = await request(server, "POST", "/api/auth/login", { body: { email, password } });
    expect(login.status).toBe(200);
    expect(login.json).toEqual({ mfaRequired: true });
    expect(cookieOf(login, "thyme_session")).toBe("");
    const challenge = cookieOf(login, "thyme_mfa");
    expect(challenge).not.toBe("");

    const wrong = await request(server, "POST", "/api/auth/mfa/verify", {
      headers: { cookie: challenge },
      body: { code: totpCode(generateTotpSecret()) },
    });
    expect(wrong.status).toBe(401);
    // The code used to enable MFA was already consumed, so replaying it fails...
    expect(
      (
        await request(server, "POST", "/api/auth/mfa/verify", {
          headers: { cookie: challenge },
          body: { code: totpCode(secret) },
        })
      ).status,
    ).toBe(401);
    // ...while the next code (one step ahead, within the drift window) works.
    const ok = await request(server, "POST", "/api/auth/mfa/verify", {
      headers: { cookie: challenge },
      body: { code: totpCode(secret, Date.now() + 30_000) },
    });
    expect(ok.status).toBe(200);
    expect(ok.json.user.email).toBe(email);
    expect(cookieOf(ok, "thyme_session")).not.toBe("");
    // A challenge works once.
    expect(
      (
        await request(server, "POST", "/api/auth/mfa/verify", {
          headers: { cookie: challenge },
          body: { code: recoveryCodes[0] },
        })
      ).status,
    ).toBe(401);

    // Recovery code sign-in, single use.
    const second = cookieOf(
      await request(server, "POST", "/api/auth/login", { body: { email, password } }),
      "thyme_mfa",
    );
    expect(
      (
        await request(server, "POST", "/api/auth/mfa/verify", {
          headers: { cookie: second },
          body: { code: recoveryCodes[0]!.toUpperCase() },
        })
      ).status,
    ).toBe(200);
    const third = cookieOf(
      await request(server, "POST", "/api/auth/login", { body: { email, password } }),
      "thyme_mfa",
    );
    expect(
      (
        await request(server, "POST", "/api/auth/mfa/verify", {
          headers: { cookie: third },
          body: { code: recoveryCodes[0] },
        })
      ).status,
    ).toBe(401);

    // Five wrong codes lock the challenge; the password has to be entered again.
    for (let i = 0; i < 5; i++) {
      await request(server, "POST", "/api/auth/mfa/verify", {
        headers: { cookie: third },
        body: { code: "000000" },
      });
    }
    const locked = await request(server, "POST", "/api/auth/mfa/verify", {
      headers: { cookie: third },
      body: { code: recoveryCodes[1] },
    });
    expect(locked.status).toBe(401);
    expect(locked.json.restart).toBe(true);

    // Turning MFA off needs the password AND a code.
    expect(
      (
        await request(server, "POST", "/api/auth/mfa/disable", {
          headers: { cookie },
          body: { password: "wrong-password", code: recoveryCodes[1] },
        })
      ).status,
    ).toBe(401);
    expect(
      (
        await request(server, "POST", "/api/auth/mfa/disable", {
          headers: { cookie },
          body: { password, code: recoveryCodes[1] },
        })
      ).status,
    ).toBe(200);
    const plain = await request(server, "POST", "/api/auth/login", { body: { email, password } });
    expect(plain.json.user.email).toBe(email);
  });
});

describe("rate limiting", () => {
  it("returns 429 with Retry-After once the login limit is exceeded", async () => {
    const server = await listen(createApp({ ...config, rateLimitEnabled: true, authRateMax: 3 }));
    try {
      const statuses: number[] = [];
      for (let i = 0; i < 5; i++) {
        const res = await request(server, "POST", "/api/auth/login", { body: { nope: true } });
        statuses.push(res.status);
        if (res.status === 429) expect(Number(res.headers["retry-after"])).toBeGreaterThan(0);
      }
      expect(statuses).toEqual([400, 400, 400, 429, 429]);
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });
});

describe.skipIf(!hasDb)("API with the PostgreSQL data layer", () => {
  let server: Server;
  const email = `test-${randomUUID()}@example.test`;
  const password = "A-long-test-password1!";
  let cookie = "";

  beforeAll(async () => {
    await seedCatalog();
    server = await listen(createApp(config));
  });
  afterAll(async () => {
    await getDb().execute(sql`DELETE FROM users WHERE email = ${email}`);
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await closeDb();
  });

  it("searches ingredients in the database with sensible ranking", async () => {
    const names = async (q: string) =>
      (
        (await request(server, "GET", `/api/pantry?q=${encodeURIComponent(q)}`)).json
          .suggestions as { name: string }[]
      ).map((s) => s.name);
    expect(await names("tomatoes")).toContain("tomato");
    expect((await names("eggs"))[0]).toBe("egg");
    expect(await names("peas")).not.toContain("peanut");
    expect(await names("cheeses")).toContain("cheddar cheese");
    const green = (await request(server, "GET", "/api/pantry?q=green%20onion")).json.suggestions[0];
    expect(green).toEqual({ name: "scallion", alias: "green onion" });
    expect((await request(server, "GET", "/api/pantry?q=oregano")).json.ambiguous).toBe(true);
  });

  it("is not injectable: payloads match nothing and the tables survive", async () => {
    for (const q of [
      "'; DROP TABLE ingredients; --",
      "' OR '1'='1",
      "%",
      "_",
      ".*",
      "((((",
      "\\",
    ]) {
      const res = await request(server, "GET", `/api/pantry?q=${encodeURIComponent(q)}`);
      expect(res.status, q).toBe(200);
      expect(res.json.suggestions, q).toEqual([]);
    }
    const union = await request(
      server,
      "GET",
      `/api/recipes/search?q=${encodeURIComponent("' UNION SELECT password_hash, email FROM users --")}`,
    );
    expect(union.status).toBe(200);
    expect(union.json.total).toBe(0);
    const wildcard = await request(
      server,
      "GET",
      `/api/recipes/search?q=${encodeURIComponent("%")}`,
    );
    expect(wildcard.json.total).toBe(0);
    const intact = await request(server, "GET", "/api/recipes/search?limit=1");
    expect(intact.json.total).toBeGreaterThanOrEqual(100); // catalog + any shared recipes
  });

  it("searches and fetches recipes from the database", async () => {
    const found = await request(server, "GET", "/api/recipes/search?q=chicken&limit=5");
    expect(found.json.total).toBeGreaterThan(0);
    expect(found.json.results.length).toBeLessThanOrEqual(5);
    const filtered = await request(
      server,
      "GET",
      "/api/recipes/search?cuisine=italian&tag=vegetarian",
    );
    expect(filtered.json.results.every((r: { cuisine: string }) => r.cuisine === "Italian")).toBe(
      true,
    );
    const one = await request(server, "GET", `/api/recipes/${found.json.results[0].id}`);
    expect(one.json.recipe.instructions.length).toBeGreaterThan(0);
    expect((await request(server, "GET", "/api/recipes/999999")).status).toBe(404);
  });

  it("registers, hashes the password, signs in, saves a profile and matches recipes", async () => {
    const reg = await request(server, "POST", "/api/auth/register", { body: { email, password } });
    expect(reg.status).toBe(201);
    expect(JSON.stringify(reg.json)).not.toContain("pbkdf2");
    const setCookie = reg.headers["set-cookie"]?.[0] ?? "";
    expect(setCookie).toContain("HttpOnly");
    expect(setCookie).toContain("SameSite=Strict");
    cookie = setCookie.split(";")[0] ?? "";

    const stored = (await getDb().execute(
      sql`SELECT password_hash FROM users WHERE email = ${email}`,
    )) as unknown as { password_hash: string }[];
    expect(stored[0]?.password_hash).toMatch(/^pbkdf2-sha256\$310000\$[0-9a-f]{32}\$[0-9a-f]{64}$/);
    expect(stored[0]?.password_hash).not.toContain(password);

    expect(
      (await request(server, "POST", "/api/auth/register", { body: { email, password } })).status,
    ).toBe(409);
    expect(
      (
        await request(server, "POST", "/api/auth/login", {
          body: { email, password: "wrong-password" },
        })
      ).status,
    ).toBe(401);
    expect(
      (
        await request(server, "POST", "/api/auth/login", {
          body: { email: "x'OR'1'='1@x.com", password: "' OR '1'='1" },
        })
      ).status,
    ).toBe(401);
    const login = await request(server, "POST", "/api/auth/login", { body: { email, password } });
    expect(login.status).toBe(200);

    const saved = await request(server, "PUT", "/api/profile", {
      headers: { cookie },
      body: { restrictions: ["vegetarian"], likes: "<script>alert(1)</script>", budget: 6.5 },
    });
    expect(saved.status).toBe(200);
    expect(saved.headers["content-type"]).toContain("application/json");
    expect(saved.json.profile.budget).toBe("6.50");
    expect(
      (
        await request(server, "PUT", "/api/profile", {
          headers: { cookie },
          body: { restrictions: ["<b>"], budget: 1 },
        })
      ).status,
    ).toBe(400);

    const matched = await request(server, "POST", "/api/recipes", {
      headers: { cookie },
      body: { pantry: ["rice", "egg", "onion"], servings: 2 },
    });
    expect(matched.status).toBe(200);
    expect(matched.json.results.totalBeforeFilter).toBeGreaterThanOrEqual(100);
    expect(matched.json.results.totalAfterFilter).toBeLessThan(100); // vegetarian filter applied

    // ---- community: share a recipe, save it, post about it, and enforce ownership ----
    const recipe = {
      title: "Test Garlic Rice",
      category: "Sides",
      cuisine: "Chinese",
      difficulty: "Easy",
      prep_time_minutes: 5,
      cook_time_minutes: 15,
      servings: 2,
      ingredients: ["1 cup rice", "2 cloves garlic", "2 scallions"],
      instructions: ["Cook the rice.", "Fry the garlic and scallions, then toss."],
      tags: ["quick"],
    };
    expect((await request(server, "POST", "/api/community/recipes", { body: recipe })).status).toBe(
      401,
    );
    await request(server, "PUT", "/api/profile", {
      headers: { cookie },
      body: { restrictions: [], display_name: "Test Cook" },
    });
    const shared = await request(server, "POST", "/api/community/recipes", {
      headers: { cookie },
      body: recipe,
    });
    expect(shared.status).toBe(201);
    const recipeId = shared.json.id as number;
    expect(recipeId).toBeGreaterThan(100000);

    const fetched = await request(server, "GET", `/api/recipes/${recipeId}`);
    expect(fetched.json.recipe.author).toBe("Test Cook");
    const feed = await request(server, "GET", "/api/community");
    expect(feed.json.recipes.some((r: { id: number }) => r.id === recipeId)).toBe(true);
    expect(JSON.stringify(feed.json)).not.toContain(email);

    // The shared recipe is matched against pantries straight away.
    const rematch = await request(server, "POST", "/api/recipes", {
      headers: { cookie },
      body: { pantry: ["rice", "garlic", "scallion"], servings: 2 },
    });
    expect(
      rematch.json.results.nothingToBuy.some(
        (t: { recipe: { id: number } }) => t.recipe.id === recipeId,
      ),
    ).toBe(true);

    expect(
      (await request(server, "PUT", `/api/me/saved/${recipeId}`, { headers: { cookie } })).status,
    ).toBe(200);
    expect(
      (await request(server, "PUT", "/api/me/saved/999999", { headers: { cookie } })).status,
    ).toBe(404);
    const savedList = await request(server, "GET", "/api/me/saved", { headers: { cookie } });
    expect(savedList.json.recipes.map((r: { id: number }) => r.id)).toContain(recipeId);

    const post = await request(server, "POST", `/api/recipes/${recipeId}/posts`, {
      headers: { cookie },
      body: { body: "<b>Made it!</b>", rating: 4 },
    });
    expect(post.status).toBe(201);
    const posts = await request(server, "GET", `/api/recipes/${recipeId}/posts`, {
      headers: { cookie },
    });
    expect(posts.json.posts[0]).toMatchObject({ body: "<b>Made it!</b>", rating: 4, mine: true });
    const anonymous = await request(server, "GET", `/api/recipes/${recipeId}/posts`);
    expect(anonymous.json.posts[0].mine).toBe(false);

    // A second account cannot delete the first account's recipe or post.
    const otherEmail = `test-${randomUUID()}@example.test`;
    const other = await request(server, "POST", "/api/auth/register", {
      body: { email: otherEmail, password },
    });
    const otherCookie = other.headers["set-cookie"]?.[0]?.split(";")[0] ?? "";
    try {
      expect(
        (
          await request(server, "DELETE", `/api/community/recipes/${recipeId}`, {
            headers: { cookie: otherCookie },
          })
        ).status,
      ).toBe(404);
      expect(
        (
          await request(server, "DELETE", `/api/posts/${post.json.id}`, {
            headers: { cookie: otherCookie },
          })
        ).status,
      ).toBe(404);
      // Nobody can delete a built-in catalog recipe.
      expect(
        (await request(server, "DELETE", "/api/community/recipes/1", { headers: { cookie } }))
          .status,
      ).toBe(404);
    } finally {
      await getDb().execute(sql`DELETE FROM users WHERE email = ${otherEmail}`);
    }

    expect(
      (await request(server, "DELETE", `/api/posts/${post.json.id}`, { headers: { cookie } }))
        .status,
    ).toBe(200);
    expect(
      (
        await request(server, "DELETE", `/api/community/recipes/${recipeId}`, {
          headers: { cookie },
        })
      ).status,
    ).toBe(200);
    expect((await request(server, "GET", `/api/recipes/${recipeId}`)).status).toBe(404);

    const out = await request(server, "POST", "/api/auth/logout", { headers: { cookie } });
    expect(out.status).toBe(200);
    const after = await request(server, "GET", "/api/auth/session", { headers: { cookie } });
    expect(after.json.user).toBeNull();
  });
});
