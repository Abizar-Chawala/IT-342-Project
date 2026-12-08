# Thyme

Thyme is a pantry-to-recipe app organized as an AWS three-tier application:

- **Presentation:** React and Vite (`src/`); screens call the REST API.
- **Logic:** Express (`server/`); handles accounts, profiles, ingredient search, and recipe matching.
- **Data:** PostgreSQL on AWS RDS, accessed only by the API through Drizzle.

## Run locally

Requires Node.js, npm, and Docker Desktop.

Start the local PostgreSQL database, apply the schema, load the ingredient and recipe catalog, and run the API and web app:

```sh
npm run db:setup
npm run dev:api
npm run dev
```

Before the first database-backed run, copy `.env.example` to `.env` (it sets `NODE_ENV=development`, which the local demo mode needs).

For a no-database recipe demo, start the API and web app in separate terminals:

```sh
npm run dev:api
npm run dev
```

The Vite dev server forwards `/api` requests to Express on port 3001. Production
deployments should host the Vite presentation tier and Node API tier separately
behind the same HTTPS origin.

Open `http://localhost:8080`, choose **Account → Continue in local demo mode**,
then select **Try a sample pantry → Conjure Recipes**. Demo sessions are local
development only. To use registration and saved profiles, copy `.env.example`
to `.env`, set the RDS variables for a reachable PostgreSQL database, and run
`npm run db:push` once. Never commit real credentials.

Run `npm test`, `npm run lint`, and `npm run build` for checks.

## Project map

- `src/routes/` and `src/components/` — presentation and page layouts.
- `src/lib/api.ts` — browser-to-API HTTP client.
- `server/` — Express endpoints, PBKDF2 password auth, and recipe logic.
- `drizzle/` — RDS schema and SQL migration.
- `src/routeTree.gen.ts` — generated TanStack Router file; do not edit.

## Milestone 2: authentication, API and security

- **Accounts:** `POST /api/auth/register`, `/login`, `/logout`, `GET /api/auth/session`. Passwords are salted PBKDF2-SHA256 (310,000 iterations); sessions are random tokens stored hashed, in `HttpOnly`, `SameSite=Strict` cookies.
- **Search (PostgreSQL):** `GET /api/pantry?q=` (ingredient autocomplete), `GET /api/recipes/search?q=&category=&cuisine=&tag=&limit=&offset=`, `GET /api/recipes/:id`. The catalog lives in the `ingredients` and `recipes` tables; load it with `npm run db:seed`.
- **Validation:** every request is parsed in `server/validate.ts` before use; SQL goes through parameterized Drizzle queries. Evidence: `npm test` and `npm run demo:security` (against any running API, e.g. `node scripts/security-demo.mjs https://your-site`).
- **Logging:** one JSON line per event (`server/logger.ts`); on AWS the CloudWatch agent ships `/var/log/thyme/api.log` to the `/thyme/api` log group. Passwords, tokens and full emails are never logged.
- **Secrets:** nothing secret is in the repo. On AWS the database credentials come from Secrets Manager through the EC2 instance role (`deploy/`).
- **Health check:** `GET /api/health` (add `?deep=1` to include a database check).

## Milestone 3: community features and multi-factor authentication

- **Saved recipes ("My Kitchen"):** `GET /api/me/saved`, `PUT|DELETE /api/me/saved/:id`. Every recipe card has a Save button.
- **Share your own recipes:** `POST /api/community/recipes` (Share a Recipe page), `GET /api/me/recipes`, `DELETE /api/community/recipes/:id` (own recipes only). Shared recipes live in the same `recipes` table (`author_id` set, ids from 100001), so search and the pantry matcher include them immediately.
- **Social feed:** `GET /api/community` (newest shared recipes and "I made this" notes); `GET|POST /api/recipes/:id/posts`, `DELETE /api/posts/:id` (own posts only). Users choose a public display name; emails are never shown.
- **MFA (authenticator app, RFC 6238 TOTP):** turned on from the Account page. Sign-in becomes password → 6-digit code (`POST /api/auth/mfa/verify`). Built with `node:crypto` only (`server/totp.ts`), no new packages. Codes are single-use (replay-protected), a sign-in challenge lasts 5 minutes and allows 5 attempts, 8 one-time recovery codes are issued (stored as SHA-256 hashes), turning MFA off needs the password and a code, and enabling it signs out other devices. Secrets are AES-256-GCM encrypted at rest when `MFA_ENCRYPTION_KEY` is set.
- **Logging:** new CloudWatch events `recipe_shared`, `post_created`, `login_mfa_required`, `mfa_enabled`, `mfa_failed`, `mfa_locked`, `mfa_disabled`. Community writes are rate limited (60/hour per IP).

### Upgrading the AWS deployment

1. On RDS, as the master user, run the new migrations (both are safe to re-run):
   `psql "host=<rds-endpoint> dbname=thyme user=<master> sslmode=require" -f drizzle/migrations/0002_community.sql -f drizzle/migrations/0003_mfa.sql`.
   Do **not** use `npm run db:push` on a database created from the `.sql` files: drizzle-kit sees a differently named email constraint and offers to truncate `users`.
2. If you use the least-privilege `thyme_app` user, re-run the new `GRANT` lines at the end of `deploy/db-app-user.sql`.
3. Add `"mfa_encryption_key": "<openssl rand -base64 32>"` to the Secrets Manager secret (`fetch-secrets.sh` exports it). Without it, MFA still works, but secrets are stored unencrypted and the API logs `mfa_encryption_key_missing` at start-up.
4. On each app server: `git pull && npm ci && sudo systemctl restart thyme-api`; rebuild and redeploy the web tier (`npm run build`).
