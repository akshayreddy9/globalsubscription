/*
 * Customer sign-in rules, kept pure so they can be unit-tested. Sign-in is passwordless: we
 * email a 6-digit code that works once, for 10 minutes, with at most 5 guesses. Accounts are
 * optional — anyone can still order and get delivery without one.
 */

export const ACCOUNT_COOKIE = "nk_account";
export const SESSION_DAYS = 30;
export const CODE_MINUTES = 10;
export const MAX_CODE_ATTEMPTS = 5;

/** A shared account for trying the site before sign-in emails are set up (ACCOUNT_DEMO=1). */
export const DEMO_EMAIL = "demo@example.com";

export function demoEnabled(): boolean {
  return process.env.ACCOUNT_DEMO === "1";
}

const enc = new TextEncoder();

const hex = (bytes: ArrayBuffer | Uint8Array) => Array.from(bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes), (b) => b.toString(16).padStart(2, "0")).join("");

export function normaliseEmail(value: unknown): string | null {
  const email = String(value ?? "").trim().toLowerCase();
  return email.length <= 120 && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) ? email : null;
}

/** Six random digits, without modulo bias. */
export function makeCode(): string {
  const buf = new Uint32Array(1);
  do crypto.getRandomValues(buf);
  while (buf[0] >= 4_294_000_000);
  return String(buf[0] % 1_000_000).padStart(6, "0");
}

export function cleanCode(value: unknown): string | null {
  const code = String(value ?? "").replace(/\s+/g, "");
  return /^\d{6}$/.test(code) ? code : null;
}

/** Secret for hashing codes, so a leaked database doesn't reveal working codes. */
export function codeSecret(): string | null {
  const s = process.env.ADMIN_SESSION_SECRET;
  if (s && s.length >= 32) return s;
  return process.env.NODE_ENV !== "production" ? "dev-only-account-code-secret" : null;
}

export async function hashCode(email: string, code: string, secret: string): Promise<string> {
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return hex(await crypto.subtle.sign("HMAC", key, enc.encode(`${email}:${code}`)));
}

/** Session tokens are random; only their SHA-256 is stored. */
export function makeSessionToken(): string {
  return hex(crypto.getRandomValues(new Uint8Array(32)));
}

export async function hashToken(token: string): Promise<string> {
  return hex(await crypto.subtle.digest("SHA-256", enc.encode(token)));
}

export function looksLikeSessionToken(token: string | undefined): token is string {
  return typeof token === "string" && /^[0-9a-f]{64}$/.test(token);
}
