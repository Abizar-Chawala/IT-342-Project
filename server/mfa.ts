import { createHash, randomBytes } from "node:crypto";
import { and, eq, gt, isNull, lt, or, sql } from "drizzle-orm";
import { getDb } from "./db.ts";
import { mfaChallenges, mfaRecoveryCodes, users } from "../drizzle/schema.ts";
import {
  generateRecoveryCodes,
  generateTotpSecret,
  hashRecoveryCode,
  openSecret,
  otpauthUri,
  sealSecret,
  verifyTotp,
} from "./totp.ts";
import type { MfaCode } from "./validate.ts";

/**
 * Multi-factor authentication with an authenticator app (TOTP) plus one-time recovery codes.
 *
 * Sign-in with MFA on is two steps: the password check creates a short-lived challenge
 * (random token in an HttpOnly cookie, only its hash in the database), and the session is only
 * issued after /api/auth/mfa/verify accepts a code for that challenge.
 */

export const CHALLENGE_LIFETIME_MS = 5 * 60_000;
export const MAX_CHALLENGE_ATTEMPTS = 5;

const sha256 = (text: string) => createHash("sha256").update(text).digest("hex");

export interface MfaStatus {
  enabled: boolean;
  recoveryCodesLeft: number;
}

export async function mfaStatus(userId: string): Promise<MfaStatus> {
  const [user] = await getDb()
    .select({ enabledAt: users.totpEnabledAt })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);
  if (!user?.enabledAt) return { enabled: false, recoveryCodesLeft: 0 };
  const [row] = await getDb()
    .select({ n: sql<number>`count(*)::int` })
    .from(mfaRecoveryCodes)
    .where(and(eq(mfaRecoveryCodes.userId, userId), isNull(mfaRecoveryCodes.usedAt)));
  return { enabled: true, recoveryCodesLeft: row?.n ?? 0 };
}

/** Step 1 of turning MFA on: store a new (not yet active) secret and hand it to the user. */
export async function beginSetup(
  userId: string,
  email: string,
): Promise<{ secret: string; uri: string } | "already-enabled"> {
  const secret = generateTotpSecret();
  const updated = await getDb()
    .update(users)
    .set({ totpSecret: sealSecret(secret), totpLastStep: null })
    .where(and(eq(users.id, userId), isNull(users.totpEnabledAt)))
    .returning({ id: users.id });
  if (updated.length === 0) return "already-enabled";
  return { secret, uri: otpauthUri(secret, email) };
}

/**
 * Accepts the code only if its time step is newer than the last one used, and records it in
 * the same UPDATE, so two requests racing with the same code cannot both succeed.
 */
async function consumeTotp(userId: string, code: string, requireEnabled: boolean) {
  const [user] = await getDb()
    .select({
      secret: users.totpSecret,
      lastStep: users.totpLastStep,
      enabledAt: users.totpEnabledAt,
    })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);
  if (!user?.secret || (requireEnabled && !user.enabledAt)) return null;
  const step = verifyTotp(openSecret(user.secret), code, user.lastStep);
  if (step === null) return null;
  const claimed = await getDb()
    .update(users)
    .set({ totpLastStep: step })
    .where(and(eq(users.id, userId), or(isNull(users.totpLastStep), lt(users.totpLastStep, step))))
    .returning({ id: users.id });
  return claimed.length > 0 ? step : null;
}

async function consumeRecoveryCode(userId: string, code: string): Promise<boolean> {
  const used = await getDb()
    .update(mfaRecoveryCodes)
    .set({ usedAt: new Date() })
    .where(
      and(
        eq(mfaRecoveryCodes.userId, userId),
        eq(mfaRecoveryCodes.codeHash, hashRecoveryCode(code)),
        isNull(mfaRecoveryCodes.usedAt),
      ),
    )
    .returning({ userId: mfaRecoveryCodes.userId });
  return used.length > 0;
}

/** Checks a second factor for a user who already has MFA on (authenticator or recovery code). */
export async function checkSecondFactor(
  userId: string,
  input: MfaCode,
): Promise<"totp" | "recovery" | null> {
  if (input.kind === "totp") {
    return (await consumeTotp(userId, input.code, true)) !== null ? "totp" : null;
  }
  return (await consumeRecoveryCode(userId, input.code)) ? "recovery" : null;
}

/** Step 2 of turning MFA on: the first good code activates it and creates recovery codes. */
export async function confirmSetup(userId: string, code: string): Promise<string[] | null> {
  const step = await consumeTotp(userId, code, false);
  if (step === null) return null;
  const codes = generateRecoveryCodes();
  const activated = await getDb().transaction(async (tx) => {
    const done = await tx
      .update(users)
      .set({ totpEnabledAt: new Date() })
      .where(and(eq(users.id, userId), isNull(users.totpEnabledAt)))
      .returning({ id: users.id });
    if (done.length === 0) return false;
    await tx.delete(mfaRecoveryCodes).where(eq(mfaRecoveryCodes.userId, userId));
    await tx
      .insert(mfaRecoveryCodes)
      .values(codes.map((c) => ({ userId, codeHash: hashRecoveryCode(c) })));
    return true;
  });
  return activated ? codes : null;
}

export async function disableMfa(userId: string): Promise<void> {
  await getDb().transaction(async (tx) => {
    await tx
      .update(users)
      .set({ totpSecret: null, totpEnabledAt: null, totpLastStep: null })
      .where(eq(users.id, userId));
    await tx.delete(mfaRecoveryCodes).where(eq(mfaRecoveryCodes.userId, userId));
    await tx.delete(mfaChallenges).where(eq(mfaChallenges.userId, userId));
  });
}

// ---- sign-in challenges ------------------------------------------------------------------------

export async function createChallenge(userId: string): Promise<string> {
  const token = randomBytes(32).toString("base64url");
  await getDb()
    .insert(mfaChallenges)
    .values({
      tokenHash: sha256(token),
      userId,
      expiresAt: new Date(Date.now() + CHALLENGE_LIFETIME_MS),
    });
  return token;
}

export type ChallengeResult =
  | { ok: true; userId: string; method: "totp" | "recovery" }
  | { ok: false; reason: "expired" | "locked" | "wrong-code"; userId?: string };

/**
 * Counts the attempt first (atomically), then checks the code. After MAX_CHALLENGE_ATTEMPTS
 * wrong codes the challenge is deleted and the user has to enter the password again, so the
 * 1-in-a-million code space cannot be brute-forced through one password check.
 */
export async function answerChallenge(token: string, input: MfaCode): Promise<ChallengeResult> {
  const tokenHash = sha256(token);
  const [challenge] = await getDb()
    .update(mfaChallenges)
    .set({ attempts: sql`${mfaChallenges.attempts} + 1` })
    .where(and(eq(mfaChallenges.tokenHash, tokenHash), gt(mfaChallenges.expiresAt, new Date())))
    .returning({ userId: mfaChallenges.userId, attempts: mfaChallenges.attempts });
  if (!challenge) return { ok: false, reason: "expired" };
  if (challenge.attempts > MAX_CHALLENGE_ATTEMPTS) {
    await getDb().delete(mfaChallenges).where(eq(mfaChallenges.tokenHash, tokenHash));
    return { ok: false, reason: "locked", userId: challenge.userId };
  }

  const method = await checkSecondFactor(challenge.userId, input);
  if (!method) return { ok: false, reason: "wrong-code", userId: challenge.userId };

  // Single use: whoever deletes the row first wins.
  const removed = await getDb()
    .delete(mfaChallenges)
    .where(eq(mfaChallenges.tokenHash, tokenHash))
    .returning({ userId: mfaChallenges.userId });
  if (removed.length === 0) return { ok: false, reason: "expired" };
  return { ok: true, userId: challenge.userId, method };
}

export async function purgeExpiredChallenges(): Promise<number> {
  const removed = await getDb()
    .delete(mfaChallenges)
    .where(lt(mfaChallenges.expiresAt, new Date()))
    .returning({ tokenHash: mfaChallenges.tokenHash });
  return removed.length;
}
