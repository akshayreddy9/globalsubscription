import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

/*
 * Customer sign-in details for "set up on my own account" orders (email, password and an optional
 * 2-step-verification backup code), so the team can sign in and activate the plan.
 *
 * They are sensitive, so:
 * - sealed with AES-256-GCM using CREDENTIALS_KEY (32 random bytes, base64) before they reach the
 *   database — a copy of the database alone reveals nothing;
 * - never put in order messages, emails, notes, logs or the order list;
 * - shown only to a signed-in admin who clicks "Show", on the order page;
 * - deleted when the order is delivered, cancelled or refunded, and after 7 days at the latest.
 *
 * The login of a "new ready account" is sealed the same way. The team adds it on the order page; the
 * customer opens it on the tracking page once the order is delivered, for KEEP_LOGIN_DAYS days.
 * Without CREDENTIALS_KEY the checkout doesn't ask for a password; the team asks in chat instead.
 */

export interface SignInDetails {
  /** Which service it is for, when an order has a separate sign-in per service. */
  service?: string;
  login: string;
  password: string;
  backupCode?: string;
}

/** How long sign-in details may be kept at most, even if an order is never closed. */
export const KEEP_DAYS = 7;

/** How long the login of a new ready account stays on the customer's order page. */
export const KEEP_LOGIN_DAYS = 30;

function key(): Buffer | null {
  const raw = process.env.CREDENTIALS_KEY;
  if (!raw) return null;
  const buf = Buffer.from(raw, "base64");
  return buf.length === 32 ? buf : null;
}

/** Whether the checkout may collect passwords (only when they can be encrypted). */
export function credentialsEnabled(): boolean {
  return key() !== null;
}

/** Encrypts any short text with CREDENTIALS_KEY. */
export function sealText(text: string): string {
  const k = key();
  if (!k) throw new Error("CREDENTIALS_KEY is not set");
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", k, iv);
  const body = Buffer.concat([cipher.update(text, "utf8"), cipher.final()]);
  return ["v1", iv.toString("base64url"), cipher.getAuthTag().toString("base64url"), body.toString("base64url")].join(".");
}

export function unsealText(sealed: string): string {
  const k = key();
  if (!k) throw new Error("CREDENTIALS_KEY is not set");
  const [v, iv, tag, body] = sealed.split(".");
  if (v !== "v1" || !iv || !tag || !body) throw new Error("Unknown format");
  const decipher = createDecipheriv("aes-256-gcm", k, Buffer.from(iv, "base64url"));
  decipher.setAuthTag(Buffer.from(tag, "base64url"));
  return Buffer.concat([decipher.update(Buffer.from(body, "base64url")), decipher.final()]).toString("utf8");
}

export function seal(details: SignInDetails[]): string {
  return sealText(JSON.stringify(details));
}

export function unseal(sealed: string): SignInDetails[] {
  const saved = JSON.parse(unsealText(sealed)) as SignInDetails | SignInDetails[];
  // Orders saved before there was one sign-in per service hold a single object.
  return Array.isArray(saved) ? saved : [saved];
}
