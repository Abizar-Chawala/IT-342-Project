# Milestone 3 deployment: community features + MFA

How to put the Milestone 3 code (saved recipes, shared recipes, community feed, "I made this"
notes, and authenticator-app MFA) on the running AWS servers. Branch: **`three-tier-split`**.
Region: **us-east-2**. Commands run on Amazon Linux through Session Manager or SSH.

Order matters: **NAT → app server (code, database, restart) → web server → test.**

---

## 0. Before you start (AWS console)

1. **Recreate the NAT gateway** (it was deleted to save money; the app server cannot `git pull`,
   `npm ci`, or read Secrets Manager without it):
   VPC → NAT gateways → Create → **public** subnet in the app server's AZ, connectivity *Public*,
   *Allocate Elastic IP* → Create. Wait for **Available**.
   Then VPC → Route tables → the app server's **private** route table → Edit routes →
   `0.0.0.0/0` → the new `nat-...` → Save. (Do not change the DB subnets' route table.)
2. **Start RDS** if it is stopped (wait for *Available*), then the **app EC2**, then the **web EC2**.
3. **Add the MFA encryption key to the existing secret** (optional but recommended; it encrypts
   users' authenticator secrets at rest):
   - Make a key on any Linux machine (or CloudShell): `openssl rand -base64 32`
   - Secrets Manager → `thyme/db-credentials` → Retrieve secret value → Edit → **Key/value** →
     Add row: key `mfa_encryption_key`, value = the output above → Save.
   - Keep the `username` and `password` rows exactly as they are.
   - Once users have turned MFA on, **never change or delete this key** (their codes would stop working).

## 1. App server (application tier)

```bash
# Is outbound internet back? (ping is blocked by design; use HTTPS)
curl -sI https://registry.npmjs.org | head -1          # expect: HTTP/2 200

# Get the new code
sudo git config --system --add safe.directory /opt/thyme
cd /opt/thyme
sudo git status --short          # if backend/package-lock.json shows as modified (M), run:
                                 #   sudo git checkout -- backend/package-lock.json
sudo git fetch origin
sudo git checkout three-tier-split
sudo git pull --ff-only origin three-tier-split
git log --oneline -1             # expect: "Milestone 3: saved recipes, shared recipes, community feed, and MFA"

# Install dependencies (npm 11; full install because db:push needs drizzle-kit)
npm -v                           # if it prints 10.x:  sudo npm install -g npm@11
cd /opt/thyme/backend
sudo npm ci
sudo chown -R thyme:thyme /opt/thyme
```

### Update the database schema (adds tables/columns, deletes nothing)

The API must be **running** (old code is fine) because `/run/thyme` only exists while it runs:

```bash
sudo systemctl start thyme-api
sudo bash -c '/opt/thyme/deploy/app/fetch-secrets.sh && set -a && . /etc/thyme/api.env && . /run/thyme/db.env && set +a && cd /opt/thyme/backend && npm run db:push'
```

Expect `[✓] Changes applied`. It adds `display_name` to profiles, `author_id`/`created_at` to recipes,
a sequence for shared-recipe ids (from 100001), the tables `saved_recipes`, `recipe_posts`,
`mfa_challenges`, `mfa_recovery_codes`, and three MFA columns on `users`.

> **If drizzle-kit asks whether to truncate or delete anything, answer No** and use the SQL files instead
> (same result, safe to run more than once):
> `sudo bash -c 'set -a; . /etc/thyme/api.env; . /run/thyme/db.env; set +a; PGPASSWORD="$RDS_PASSWORD" psql "host=$RDS_HOSTNAME port=$RDS_PORT user=$RDS_USERNAME dbname=$RDS_DB_NAME sslmode=require" -f /opt/thyme/backend/drizzle/migrations/0002_community.sql -f /opt/thyme/backend/drizzle/migrations/0003_mfa.sql'`

### Restart and check

```bash
sudo systemctl restart thyme-api
sleep 3
curl -s "localhost:3001/api/health?deep=1"                # {"ok":true,"db":"up"}
sudo grep server_started /var/log/thyme/api.log | tail -1  # "mfaSecretsEncrypted":true if step 0.3 was done
curl -s localhost:3001/api/community                       # {"recipes":[],"posts":[]}
```

If it does not start: `sudo systemctl status thyme-api` and `sudo tail -30 /var/log/thyme/api.log`.

## 2. Web server (presentation tier)

The built frontend (`frontend/.output`) is committed, so there is **no npm install or build** here.

```bash
sudo git config --system --add safe.directory /opt/thyme
cd /opt/thyme
stat -c '%U:%G' frontend           # remember the owner (e.g. thyme-web:thyme-web)
sudo git status --short            # discard local changes to tracked files if any: sudo git checkout -- <file>
sudo git fetch origin
sudo git checkout three-tier-split
sudo git pull --ff-only origin three-tier-split
sudo chown -R thyme-web:thyme-web /opt/thyme     # use the owner printed by stat above
sudo systemctl restart thyme-web
curl -s -o /dev/null -w "%{http_code}\n" localhost/            # 200
curl -s -o /dev/null -w "%{http_code}\n" localhost/community   # 200
curl -s localhost/api/health                                   # {"ok":true} through nginx
```

nginx needs no change (`/etc/nginx/conf.d/thyme.conf` already sends `/api/` to the app server).

## 3. Test in the browser (`http://<web-public-ip>`)

1. **Account** → sign in (or register). Set a **Display name** → Save profile.
2. **Pantry Grove** → *Try a sample pantry* → *Conjure Recipes* → press **☆ Save** on a recipe →
   **My Kitchen** shows it.
3. **Community** → **+ Share a recipe** → submit → it opens the new recipe page ("Shared by …").
   Add a note under *Cook's notes* with a rating → it shows on **Community** under *Recently cooked*.
4. **MFA:** Account → *Two-factor authentication* → **Turn on** → in Google/Microsoft Authenticator choose
   *Enter a setup key* (time-based), type the key → enter the 6-digit code → save the recovery codes.
5. **Sign out → sign in**: after the password it asks for the 6-digit code. Also try a wrong code
   (error) and *Use a recovery code* (works once).

Screenshots for the submission: steps 3–5, plus CloudWatch (below).

## 4. CloudWatch evidence

CloudWatch (us-east-2) → Logs Insights → log group `/thyme/api`:

```
fields @timestamp, event, userId, ip, mfa
| filter event in ["login_mfa_required", "login_success", "mfa_failed", "mfa_enabled", "recipe_shared", "post_created"]
| sort @timestamp desc
| limit 50
```

Optional alarm for MFA brute force: metric filter `{ $.event = "mfa_failed" }` → alarm when ≥ 10 in 5 minutes.

## 5. Cost: turn things off afterwards

Delete the NAT gateway and release its Elastic IP when you are done updating (the running API does not
need outbound internet until its next restart: the secret is read at start-up). Remember: restarting
`thyme-api` without a NAT fails, because `fetch-secrets.sh` cannot reach Secrets Manager.

## What changed in the code (for the presentation)

| Area | Files |
| --- | --- |
| Schema + migrations | `backend/drizzle/schema.ts`, `backend/drizzle/migrations/0002_community.sql`, `0003_mfa.sql` |
| Community API (save, share, posts) | `backend/server/community.ts`, routes in `backend/server/app.ts` |
| MFA (RFC 6238 TOTP on `node:crypto`, no new packages) | `backend/server/totp.ts`, `backend/server/mfa.ts`, login + `/api/auth/mfa/*` in `app.ts` |
| Validation | `backend/server/validate.ts` (recipes, posts, display name, codes) |
| Frontend | `frontend/src/routes/_authenticated/{community,kitchen,share,recipe.$id}.tsx`, `components/MfaSettings.tsx`, sign-in code step in `routes/account.tsx` |
| Tests | `backend/server/totp.test.ts` (RFC test vectors), `validate.test.ts`, `api.test.ts` (full flows against PostgreSQL) |

MFA security details: codes are single-use (replay-protected), a sign-in challenge lasts 5 minutes with at
most 5 tries, 8 recovery codes are stored only as SHA-256 hashes, turning MFA off needs the password **and** a
code, turning it on signs out other devices, and authenticator secrets are AES-256-GCM encrypted with
`mfa_encryption_key`. Community writes are rate limited (60 per hour per IP), users can only delete their own
recipes and notes, and the built-in catalog cannot be deleted.
