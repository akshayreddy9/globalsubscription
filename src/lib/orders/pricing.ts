import type { Product } from "@/lib/catalog/types";

/*
 * Server-side pricing. The browser only sends product slugs, plan ids and quantities; every
 * price, discount and total is worked out here from the catalog, so a tampered cart can never
 * change what the customer is asked to pay. Pure functions (no database) so they are easy to test.
 */

export const MAX_LINES = 20;
export const MAX_QTY = 5;

export interface CartLineInput {
  slug: string;
  planId: string;
  qty: number;
}

export interface PricedLine {
  slug: string;
  title: string;
  planId: string;
  planLabel: string;
  months?: number;
  unitCents: number;
  qty: number;
  totalCents: number;
}

export interface Coupon {
  code: string;
  kind: "percent" | "fixed";
  /** Percent (1–90) or US cents. */
  value: number;
  active: boolean;
  minCents: number;
  maxUses: number | null;
  uses: number;
  expiresAt: string | null;
  note: string | null;
}

export type PriceResult =
  | { ok: true; lines: PricedLine[]; subtotalCents: number; discountCents: number; totalCents: number; coupon: string | null }
  | { ok: false; error: string };

export function priceCart(input: CartLineInput[], products: Product[]): PriceResult {
  if (!Array.isArray(input) || input.length === 0) return { ok: false, error: "Your cart is empty." };
  if (input.length > MAX_LINES) return { ok: false, error: "Too many items in one order." };
  const lines: PricedLine[] = [];
  for (const raw of input) {
    const product = products.find((p) => p.slug === raw?.slug);
    const plan = product?.plans.find((p) => p.id === raw?.planId);
    if (!product || !plan) return { ok: false, error: "An item in your cart is no longer sold. Remove it and try again." };
    if (!plan.inStock) return { ok: false, error: `${product.title} (${plan.label}) is out of stock.` };
    // Timed plans activate one account, so one per order; gift cards can be bought in multiples.
    const max = plan.months ? 1 : MAX_QTY;
    const qty = Math.min(max, Math.max(1, Math.floor(Number(raw.qty) || 1)));
    if (lines.some((l) => l.planId === plan.id)) return { ok: false, error: "The same plan is in your cart twice." };
    lines.push({ slug: product.slug, title: product.title, planId: plan.id, planLabel: plan.label, months: plan.months, unitCents: plan.priceCents, qty, totalCents: plan.priceCents * qty });
  }
  const subtotalCents = lines.reduce((s, l) => s + l.totalCents, 0);
  return { ok: true, lines, subtotalCents, discountCents: 0, totalCents: subtotalCents, coupon: null };
}

/** Normalises what a customer types ("  summer10 " → "SUMMER10"). */
export function normaliseCode(code: string): string {
  return code.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, "").slice(0, 24);
}

export function couponProblem(c: Coupon | undefined, subtotalCents: number, now = new Date()): string | null {
  if (!c || !c.active) return "That code isn't valid.";
  if (c.expiresAt && new Date(`${c.expiresAt}T23:59:59Z`) < now) return "That code has expired.";
  if (c.maxUses !== null && c.uses >= c.maxUses) return "That code has been fully used.";
  if (subtotalCents < c.minCents) return `That code needs an order of at least $${(c.minCents / 100).toFixed(2)}.`;
  return null;
}

export function discountFor(c: Coupon, subtotalCents: number): number {
  const raw = c.kind === "percent" ? Math.round((subtotalCents * Math.min(90, c.value)) / 100) : c.value;
  return Math.max(0, Math.min(subtotalCents, raw));
}

/** Applies a coupon to a priced cart (or explains why it can't). */
export function applyCoupon(priced: Extract<PriceResult, { ok: true }>, c: Coupon | undefined, now = new Date()): PriceResult {
  const problem = couponProblem(c, priced.subtotalCents, now);
  if (problem) return { ok: false, error: problem };
  const discountCents = discountFor(c!, priced.subtotalCents);
  return { ...priced, discountCents, totalCents: priced.subtotalCents - discountCents, coupon: c!.code };
}

const ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ"; // no 0/O, 1/I/L

/** "NK-7Q4K2": short enough to read over chat, ~28 million combinations per prefix. */
export function makeOrderId(prefix: string, random: (n: number) => Uint8Array = (n) => crypto.getRandomValues(new Uint8Array(n))): string {
  const bytes = random(5);
  return `${prefix}-${Array.from(bytes, (b) => ALPHABET[b % ALPHABET.length]).join("")}`;
}

export const ORDER_STATUSES = ["new", "awaiting_payment", "paid", "delivered", "cancelled", "refunded"] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

/** Customer-facing wording for each status. */
export const statusInfo: Record<OrderStatus, { label: string; detail: string; tone: "neutral" | "warn" | "good" | "bad" | "lime" }> = {
  new: { label: "Not paid yet", detail: "We've got your order request and will confirm availability shortly.", tone: "warn" },
  awaiting_payment: { label: "Awaiting payment", detail: "We've sent you a secure payment link. Delivery starts as soon as payment is confirmed.", tone: "warn" },
  paid: { label: "Paid — delivering", detail: "Payment confirmed. Your activation is on its way.", tone: "neutral" },
  delivered: { label: "Delivered", detail: "Your order has been delivered. It's covered by the warranty shown on the product page.", tone: "good" },
  cancelled: { label: "Cancelled", detail: "This order was cancelled. Nothing was charged, or the payment was returned.", tone: "bad" },
  refunded: { label: "Refunded", detail: "This order was refunded.", tone: "bad" },
};

export function isOrderStatus(v: unknown): v is OrderStatus {
  return typeof v === "string" && (ORDER_STATUSES as readonly string[]).includes(v);
}
