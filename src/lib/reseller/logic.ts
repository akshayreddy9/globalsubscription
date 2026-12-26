import type { OrderStatus } from "@/lib/orders/pricing";

/*
 * Reseller API rules, kept pure so they can be unit-tested. The API follows the format most
 * reseller panels already speak (actions: services, add, status, balance), so another store
 * can import our services and forward its orders without custom code.
 */

export const MAX_DISCOUNT_PCT = 90;

/** Wholesale unit price for a reseller: the retail price minus their discount, never below 1 cent. */
export function resellerUnitCents(retailCents: number, discountPct: number): number {
  const d = Math.min(MAX_DISCOUNT_PCT, Math.max(0, Math.floor(discountPct)));
  return Math.max(1, Math.round((retailCents * (100 - d)) / 100));
}

/** Panels price services "per 1000 units"; one subscription is one unit, so rate = unit price × 1000. */
export function ratePer1000(unitCents: number): string {
  return ((unitCents * 1000) / 100).toFixed(2);
}

export function usd(cents: number): string {
  return (cents / 100).toFixed(2);
}

export type ApiStatus = "Pending" | "In progress" | "Completed" | "Canceled";

/** Our order statuses mapped to the four words reseller panels understand. */
export function apiStatus(status: OrderStatus): ApiStatus {
  switch (status) {
    case "delivered":
      return "Completed";
    case "cancelled":
    case "refunded":
      return "Canceled";
    case "paid":
      return "In progress";
    default:
      return "Pending";
  }
}

/** Cancelled or refunded API orders give the reseller their money back (once). */
export function refundsReseller(status: OrderStatus): boolean {
  return status === "cancelled" || status === "refunded";
}

export const API_ACTIONS = ["services", "add", "status", "balance"] as const;
export type ApiAction = (typeof API_ACTIONS)[number];

/** Sign-in fields of action=add. Only read from the request body: addresses end up in server logs. */
const SECRET_PARAMS = ["password", "backup_code"];

/** Reads request parameters from the query string and a form-encoded, multipart or JSON body. */
export async function readParams(request: Request): Promise<Record<string, string>> {
  const out: Record<string, string> = {};
  for (const [k, v] of new URL(request.url).searchParams) out[SECRET_PARAMS.includes(k) ? "secret_in_url" : k] = v;
  if (request.method !== "POST") return out;
  const type = request.headers.get("content-type") ?? "";
  try {
    if (type.includes("application/json")) {
      const body = (await request.json()) as unknown;
      if (body && typeof body === "object") for (const [k, v] of Object.entries(body)) if (v !== null && v !== undefined) out[k] = String(v);
    } else if (type.includes("form")) {
      const form = await request.formData();
      for (const [k, v] of form) if (typeof v === "string") out[k] = v;
    } else {
      const text = await request.text();
      if (text) for (const [k, v] of new URLSearchParams(text)) out[k] = v;
    }
  } catch {
    // Unreadable body: fall back to query parameters only.
  }
  return out;
}

/** A positive whole number, or undefined. */
export function toId(value: string | undefined): number | undefined {
  if (!value || !/^\d{1,12}$/.test(value.trim())) return undefined;
  const n = Number(value.trim());
  return n > 0 ? n : undefined;
}

/** "1,2, 3" → [1,2,3] (unique, valid IDs only, at most 100). */
export function toIdList(value: string | undefined): number[] {
  if (!value) return [];
  const ids = value
    .split(",")
    .map((v) => toId(v))
    .filter((v): v is number => v !== undefined);
  return [...new Set(ids)].slice(0, 100);
}

/** API keys look like "nk_" + 40 hex characters; only a SHA-256 hash is stored. */
export function makeApiKey(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(20));
  return `nk_${Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("")}`;
}

export function looksLikeApiKey(key: string): boolean {
  return /^nk_[0-9a-f]{40}$/.test(key);
}

export async function hashKey(key: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(key));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

/** What the admin sees instead of the full key: "nk_3f9a…c21b". */
export function keyPreview(key: string): string {
  return `${key.slice(0, 7)}…${key.slice(-4)}`;
}
