import {
  createCipheriv,
  createDecipheriv,
  createHash,
  createHmac,
  randomBytes,
  randomInt,
  timingSafeEqual,
} from "node:crypto";

/**
 * Time-based one-time passwords (RFC 6238, the codes Google Authenticator, Microsoft
 * Authenticator, Authy, 1Password etc. show). Built on node:crypto only, so the project needs
 * no extra package: HMAC-SHA1 over the 30-second time step, 6 digits.
 */

export const TOTP_PERIOD_SECONDS = 30;
const DIGITS = 6;
/** Accept one step either side of "now" to absorb phone/server clock drift (about +/-30 s). */
const DRIFT_STEPS = 1;

const BASE32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

export function base32Encode(bytes: Uint8Array): string {
  let bits = 0;
  let value = 0;
  let out = "";
  for (const byte of bytes) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      out += BASE32[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) out += BASE32[(value << (5 - bits)) & 31];
  return out;
}

export function base32Decode(text: string): Buffer {
  const clean = text.toUpperCase().replace(/[\s=-]/g, "");
  let bits = 0;
  let value = 0;
  const out: number[] = [];
  for (const ch of clean) {
    const index = BASE32.indexOf(ch);
    if (index === -1) throw new Error("Invalid base32 character.");
    value = (value << 5) | index;
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return Buffer.from(out);
}

/** A new 160-bit secret, base32 encoded (the "setup key" typed into an authenticator app). */
export function generateTotpSecret(): string {
  return base32Encode(randomBytes(20));
}

export function timeStep(nowMs: number = Date.now()): number {
  return Math.floor(nowMs / 1000 / TOTP_PERIOD_SECONDS);
}

/** HOTP (RFC 4226) value for one counter; `digits` is 6 for the app, 8 for the RFC test vectors. */
export function hotp(secret: Buffer, counter: number, digits = DIGITS): string {
  const message = Buffer.alloc(8);
  message.writeBigUInt64BE(BigInt(counter));
  const mac = createHmac("sha1", secret).update(message).digest();
  const offset = mac[mac.length - 1]! & 0x0f;
  const binary =
    ((mac[offset]! & 0x7f) << 24) |
    (mac[offset + 1]! << 16) |
    (mac[offset + 2]! << 8) |
    mac[offset + 3]!;
  return String(binary % 10 ** digits).padStart(digits, "0");
}

export function totpCode(secretBase32: string, nowMs: number = Date.now()): string {
  return hotp(base32Decode(secretBase32), timeStep(nowMs));
}

/**
 * Checks a 6-digit code. Returns the time step it matched, or null. Steps at or before
 * `lastUsedStep` are refused, so a code (even one seen over someone's shoulder) works once.
 */
export function verifyTotp(
  secretBase32: string,
  code: string,
  lastUsedStep: number | null,
  nowMs: number = Date.now(),
): number | null {
  if (!/^\d{6}$/.test(code)) return null;
  const secret = base32Decode(secretBase32);
  const current = timeStep(nowMs);
  const given = Buffer.from(code);
  let matched: number | null = null;
  // Check every candidate step (no early exit) so timing does not reveal which one matched.
  for (let step = current - DRIFT_STEPS; step <= current + DRIFT_STEPS; step++) {
    const expected = Buffer.from(hotp(secret, step));
    if (timingSafeEqual(expected, given) && (lastUsedStep === null || step > lastUsedStep)) {
      matched ??= step;
    }
  }
  return matched;
}

/** The link authenticator apps understand (tap on a phone, or paste into a desktop app). */
export function otpauthUri(secretBase32: string, accountName: string): string {
  const label = encodeURIComponent(`Thyme:${accountName}`);
  const params = new URLSearchParams({
    secret: secretBase32,
    issuer: "Thyme",
    algorithm: "SHA1",
    digits: String(DIGITS),
    period: String(TOTP_PERIOD_SECONDS),
  });
  return `otpauth://totp/${label}?${params}`;
}

// ---- recovery codes ----------------------------------------------------------------------------

const RECOVERY_ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789"; // no 0/o, 1/l/i look-alikes

/** Eight one-time backup codes like "k7m2-x9qp", shown to the user once. */
export function generateRecoveryCodes(count = 8): string[] {
  return Array.from({ length: count }, () => {
    let raw = "";
    for (let i = 0; i < 8; i++) raw += RECOVERY_ALPHABET[randomInt(RECOVERY_ALPHABET.length)];
    return `${raw.slice(0, 4)}-${raw.slice(4)}`;
  });
}

export function normalizeRecoveryCode(code: string): string {
  return code.toLowerCase().replace(/[\s-]/g, "");
}

/** Recovery codes are long random values, so a plain SHA-256 is enough to store them safely. */
export function hashRecoveryCode(code: string): string {
  return createHash("sha256").update(normalizeRecoveryCode(code)).digest("hex");
}

// ---- encryption of the stored secret ----------------------------------------------------------

/**
 * Optional MFA_ENCRYPTION_KEY: 32 random bytes, base64 (`openssl rand -base64 32`), kept in
 * AWS Secrets Manager next to the database password. With it, a stolen database copy does not
 * reveal anyone's authenticator secret.
 */
function encryptionKey(): Buffer | null {
  const configured = process.env["MFA_ENCRYPTION_KEY"];
  if (!configured) return null;
  const key = Buffer.from(configured, "base64");
  if (key.length !== 32) throw new Error("MFA_ENCRYPTION_KEY must be 32 bytes, base64 encoded.");
  return key;
}

export function mfaEncryptionConfigured(): boolean {
  return encryptionKey() !== null;
}

export function sealSecret(secretBase32: string): string {
  const key = encryptionKey();
  if (!key) return `plain:${secretBase32}`;
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([cipher.update(secretBase32, "utf8"), cipher.final()]);
  const parts = [iv, cipher.getAuthTag(), encrypted].map((p) => p.toString("base64"));
  return `v1:${parts.join(":")}`;
}

export function openSecret(stored: string): string {
  if (stored.startsWith("plain:")) return stored.slice("plain:".length);
  const [version, iv, tag, data] = stored.split(":");
  if (version !== "v1" || !iv || !tag || !data) throw new Error("Unknown MFA secret format.");
  const key = encryptionKey();
  if (!key) throw new Error("MFA_ENCRYPTION_KEY is required to read encrypted MFA secrets.");
  const decipher = createDecipheriv("aes-256-gcm", key, Buffer.from(iv, "base64"));
  decipher.setAuthTag(Buffer.from(tag, "base64"));
  return Buffer.concat([decipher.update(Buffer.from(data, "base64")), decipher.final()]).toString(
    "utf8",
  );
}
