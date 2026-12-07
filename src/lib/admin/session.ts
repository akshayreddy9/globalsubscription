/*
 * Admin session token: "<payload>.<signature>", where the payload holds an expiry time and
 * the signature is HMAC-SHA256 with ADMIN_SESSION_SECRET. Stored in an httpOnly, SameSite=Lax
 * cookie. Uses Web Crypto only, so it runs in the proxy and in server code alike.
 */

export const ADMIN_COOKIE = "nk_admin";
export const SESSION_HOURS = 12;

const enc = new TextEncoder();

function secret(): string | null {
  const s = process.env.ADMIN_SESSION_SECRET;
  if (s && s.length >= 32) return s;
  // Development convenience only: derive a per-machine secret from the password.
  if (process.env.NODE_ENV !== "production" && process.env.ADMIN_PASSWORD) return `dev-only:${process.env.ADMIN_PASSWORD}:change-me-in-production`;
  return null;
}

function b64url(bytes: ArrayBuffer | Uint8Array): string {
  const arr = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  let s = "";
  for (const b of arr) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromB64url(s: string): Uint8Array {
  const bin = atob(s.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((s.length + 3) % 4));
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}

async function key(s: string) {
  return crypto.subtle.importKey("raw", enc.encode(s), { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]);
}

export async function createSessionToken(now = Date.now()): Promise<string> {
  const s = secret();
  if (!s) throw new Error("ADMIN_SESSION_SECRET is not set (at least 32 characters).");
  const payload = b64url(enc.encode(JSON.stringify({ exp: now + SESSION_HOURS * 3600_000 })));
  const sig = b64url(await crypto.subtle.sign("HMAC", await key(s), enc.encode(payload)));
  return `${payload}.${sig}`;
}

export async function verifySessionToken(token: string | undefined, now = Date.now()): Promise<boolean> {
  const s = secret();
  if (!token || !s) return false;
  const [payload, sig] = token.split(".");
  if (!payload || !sig) return false;
  try {
    const sigBytes = fromB64url(sig);
    const valid = await crypto.subtle.verify("HMAC", await key(s), sigBytes as BufferSource, enc.encode(payload));
    if (!valid) return false;
    const { exp } = JSON.parse(new TextDecoder().decode(fromB64url(payload))) as { exp?: number };
    return typeof exp === "number" && exp > now;
  } catch {
    return false;
  }
}

/** Constant-time password check against ADMIN_PASSWORD. */
export async function checkPassword(input: string): Promise<boolean> {
  const expected = process.env.ADMIN_PASSWORD;
  if (!expected) return false;
  // Compare SHA-256 digests so the comparison length never depends on the input.
  const [a, b] = await Promise.all([crypto.subtle.digest("SHA-256", enc.encode(input)), crypto.subtle.digest("SHA-256", enc.encode(expected))]);
  const x = new Uint8Array(a);
  const y = new Uint8Array(b);
  let diff = 0;
  for (let i = 0; i < x.length; i++) diff |= x[i] ^ y[i];
  return diff === 0;
}

export function adminConfigured(): { ok: boolean; missing: string[] } {
  const missing: string[] = [];
  if (!process.env.ADMIN_PASSWORD) missing.push("ADMIN_PASSWORD");
  if (!secret()) missing.push("ADMIN_SESSION_SECRET");
  return { ok: missing.length === 0, missing };
}
