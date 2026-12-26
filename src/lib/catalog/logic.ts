import { closeMatch } from "@/lib/search";
import type { Availability, CategorySlug, DeliveryMethod, Plan, Product } from "./types";

export type * from "./types";

/*
 * Pure catalog helpers: pricing, availability, filtering. No data access, so client
 * components and tests import this module directly.
 */

export function isInStock(product: Product): boolean {
  return product.plans.some((p) => p.inStock);
}

/** Cheapest in-stock plan, or cheapest overall when nothing is in stock. */
export function cheapestPlan(product: Product): Plan {
  const pool = isInStock(product) ? product.plans.filter((p) => p.inStock) : product.plans;
  return pool.reduce((a, b) => (b.priceCents < a.priceCents ? b : a));
}

export function priceRange(product: Product): { low: number; high: number } {
  const prices = product.plans.map((p) => p.priceCents);
  return { low: Math.min(...prices), high: Math.max(...prices) };
}

export function perMonthCents(plan: Plan): number | undefined {
  return plan.months ? Math.round(plan.priceCents / plan.months) : undefined;
}

/**
 * Whole-percent saving versus the provider's official monthly price for the same duration.
 * Returns undefined when there is no verified official price or no real saving.
 */
export function savingPercent(product: Product, plan: Plan): number | undefined {
  if (!product.officialMonthlyCents || !plan.months) return undefined;
  const official = product.officialMonthlyCents * plan.months;
  const pct = Math.floor((1 - plan.priceCents / official) * 100);
  return pct >= 5 ? pct : undefined;
}

/**
 * The provider's official price for the same plan (official monthly × months), shown struck through
 * next to ours. Only when there's a real saving, so we never show a "discount" that isn't one.
 */
export function officialPriceCents(product: Product, plan: Plan): number | undefined {
  return savingPercent(product, plan) && product.officialMonthlyCents && plan.months ? product.officialMonthlyCents * plan.months : undefined;
}

/** Best saving across a product's in-stock plans, for "save up to" labels. */
export function bestSaving(product: Product): number | undefined {
  const values = product.plans.filter((p) => p.inStock).map((p) => savingPercent(product, p) ?? 0);
  const best = Math.max(0, ...values);
  return best > 0 ? best : undefined;
}

export function isAvailableIn(availability: Availability, country: string): boolean {
  if (availability.kind === "worldwide") return true;
  if (availability.kind === "only") return availability.countries.includes(country);
  return !availability.countries.includes(country);
}

export const deliveryLabels: Record<DeliveryMethod, { short: string; long: string }> = {
  account_setup: {
    short: "Set up on your account",
    long: "Our team signs in to your own account and activates the plan for you — or gives you a brand-new account with it already active. The sign-in you enter at checkout is encrypted, seen only by our team and deleted when the order is done.",
  },
  activation_link: { short: "Activation link", long: "We send a one-time link. You open it while signed in to your own account — no password needed." },
  redemption_code: { short: "Redeem code", long: "We send a code. You redeem it on the provider's website or app, on your own account." },
  licence_key: { short: "Licence key", long: "We send a genuine licence key that you activate on your own account." },
  manual: { short: "Set up by our team", long: "Our team issues your licence after your order is confirmed and messages you when it's ready." },
};

/* ---------- Listing: filtering, sorting, search ---------- */

export type SortKey = "featured" | "price-asc" | "price-desc" | "saving" | "name";

export interface ListingOptions {
  category?: CategorySlug;
  sort?: SortKey;
  /** Only the owner's picks: hero products and featured ones. */
  popular?: boolean;
  inStockOnly?: boolean;
  query?: string;
}

export function isSortKey(v: unknown): v is SortKey {
  return v === "featured" || v === "price-asc" || v === "price-desc" || v === "saving" || v === "name";
}

function matchesQuery(p: Product, query: string): boolean {
  const haystack = [p.title, p.brand, p.tagline, p.category].join(" ").toLowerCase();
  return query
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .every((t) => haystack.includes(t));
}

/** Hero products first, by their rank; everything else after (Infinity). */
export function heroOrder(p: Product): number {
  return p.heroRank ?? Number.POSITIVE_INFINITY;
}

/** Pure so it can be unit-tested and shared by the shop, category and search views. */
export function filterAndSort(all: Product[], opts: ListingOptions = {}): Product[] {
  const { query } = opts;
  // Close matches only when nothing matches as typed, so "spotfy" still finds Spotify.
  const matches = !query ? null : all.some((p) => matchesQuery(p, query)) ? matchesQuery : (p: Product, q: string) => closeMatch(`${p.title} ${p.brand}`, q);
  const result = all.filter(
    (p) =>
      (!opts.category || p.category === opts.category) &&
      (!opts.popular || Boolean(p.heroRank || p.featured)) &&
      (!opts.inStockOnly || isInStock(p)) &&
      (!query || !matches || matches(p, query)),
  );
  const price = (p: Product) => cheapestPlan(p).priceCents;
  const cmp: Record<SortKey, (a: Product, b: Product) => number> = {
    featured: (a, b) => heroOrder(a) - heroOrder(b) || Number(b.featured) - Number(a.featured) || Number(isInStock(b)) - Number(isInStock(a)) || a.title.localeCompare(b.title),
    "price-asc": (a, b) => price(a) - price(b),
    "price-desc": (a, b) => price(b) - price(a),
    saving: (a, b) => (bestSaving(b) ?? 0) - (bestSaving(a) ?? 0),
    name: (a, b) => a.title.localeCompare(b.title),
  };
  return result.sort(cmp[opts.sort ?? "featured"]);
}
