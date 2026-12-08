// @vitest-environment node
import { describe, expect, it } from "vitest";
import {
  base32Decode,
  base32Encode,
  generateRecoveryCodes,
  generateTotpSecret,
  hashRecoveryCode,
  hotp,
  openSecret,
  otpauthUri,
  sealSecret,
  timeStep,
  totpCode,
  verifyTotp,
} from "./totp.ts";
import { parseMfaCode } from "./validate.ts";

// RFC 6238 Appendix B: SHA-1 secret is the ASCII string "12345678901234567890".
const RFC_SECRET = Buffer.from("12345678901234567890");

describe("TOTP (RFC 6238)", () => {
  it("matches the official SHA-1 test vectors", () => {
    const vectors: [number, string][] = [
      [59, "94287082"],
      [1111111109, "07081804"],
      [1111111111, "14050471"],
      [1234567890, "89005924"],
      [2000000000, "69279037"],
      [20000000000, "65353130"],
    ];
    for (const [seconds, expected] of vectors) {
      expect(hotp(RFC_SECRET, Math.floor(seconds / 30), 8), String(seconds)).toBe(expected);
    }
  });

  it("round-trips base32 and produces 6-digit codes for the app", () => {
    const b32 = base32Encode(RFC_SECRET);
    expect(b32).toBe("GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ");
    expect(base32Decode(b32).equals(RFC_SECRET)).toBe(true);
    expect(totpCode(b32, 59_000)).toBe("287082");
    expect(generateTotpSecret()).toMatch(/^[A-Z2-7]{32}$/);
  });

  it("accepts the current code and one step of clock drift, nothing older", () => {
    const secret = generateTotpSecret();
    const now = 1_800_000_000_000;
    const step = timeStep(now);
    expect(verifyTotp(secret, totpCode(secret, now), null, now)).toBe(step);
    expect(verifyTotp(secret, totpCode(secret, now - 30_000), null, now)).toBe(step - 1);
    expect(verifyTotp(secret, totpCode(secret, now + 30_000), null, now)).toBe(step + 1);
    expect(verifyTotp(secret, totpCode(secret, now - 90_000), null, now)).toBeNull();
    expect(verifyTotp(secret, "abcdef", null, now)).toBeNull();
  });

  it("refuses to accept the same code twice (replay)", () => {
    const secret = generateTotpSecret();
    const now = 1_800_000_000_000;
    const used = verifyTotp(secret, totpCode(secret, now), null, now);
    expect(verifyTotp(secret, totpCode(secret, now), used, now)).toBeNull();
  });

  it("builds an otpauth link authenticator apps understand", () => {
    const uri = otpauthUri("ABCDEF", "cook@example.com");
    expect(uri.startsWith("otpauth://totp/Thyme%3Acook%40example.com?")).toBe(true);
    expect(uri).toContain("secret=ABCDEF");
    expect(uri).toContain("issuer=Thyme");
  });
});

describe("MFA secrets at rest", () => {
  it("encrypts with AES-256-GCM when MFA_ENCRYPTION_KEY is set, and detects tampering", () => {
    const previous = process.env["MFA_ENCRYPTION_KEY"];
    process.env["MFA_ENCRYPTION_KEY"] = Buffer.alloc(32, 7).toString("base64");
    try {
      const sealed = sealSecret("JBSWY3DPEHPK3PXP");
      expect(sealed.startsWith("v1:")).toBe(true);
      expect(sealed).not.toContain("JBSWY3DPEHPK3PXP");
      expect(openSecret(sealed)).toBe("JBSWY3DPEHPK3PXP");
      const tampered = sealed.slice(0, -2) + (sealed.endsWith("A") ? "B" : "A") + "=";
      expect(() => openSecret(tampered)).toThrow();
    } finally {
      if (previous === undefined) delete process.env["MFA_ENCRYPTION_KEY"];
      else process.env["MFA_ENCRYPTION_KEY"] = previous;
    }
  });

  it("falls back to a marked plain value without a key", () => {
    const previous = process.env["MFA_ENCRYPTION_KEY"];
    delete process.env["MFA_ENCRYPTION_KEY"];
    try {
      expect(openSecret(sealSecret("ABC"))).toBe("ABC");
    } finally {
      if (previous !== undefined) process.env["MFA_ENCRYPTION_KEY"] = previous;
    }
  });
});

describe("recovery codes and code input", () => {
  it("generates 8 distinct readable codes and hashes them format-insensitively", () => {
    const codes = generateRecoveryCodes();
    expect(codes).toHaveLength(8);
    expect(new Set(codes).size).toBe(8);
    for (const c of codes) expect(c).toMatch(/^[a-z2-9]{4}-[a-z2-9]{4}$/);
    expect(hashRecoveryCode("ABCD-EFGH")).toBe(hashRecoveryCode("abcdefgh"));
  });

  it("parses authenticator and recovery codes, rejecting anything else", () => {
    expect(parseMfaCode(" 123 456 ")).toEqual({
      ok: true,
      value: { kind: "totp", code: "123456" },
    });
    expect(parseMfaCode("K7M2-X9QP")).toEqual({
      ok: true,
      value: { kind: "recovery", code: "k7m2x9qp" },
    });
    for (const bad of ["12345", "1234567", "' OR 1=1", 123456, null, "abc"]) {
      expect(parseMfaCode(bad).ok, String(bad)).toBe(false);
    }
  });
});
