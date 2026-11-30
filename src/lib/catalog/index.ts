import { categories, products } from "./seed";
import type { Availability, Category, CategorySlug, DeliveryMethod, Plan, Product } from "./types";

export type * from "./types";

/*
 * Catalog read API. Pages depend only on these functions, so moving from the seed file to
 * a database is a change inside this module. Kept async for that reason.
 */

export async function listCategories(): Promise<Category[]> {
  return categories;
}

export async function getCategory(slug: string): Promise<Category | undefined> {
  return categories.find((c) => c.slug === slug);
}

export async function listProducts(): Promise<Product[]> {
  return products;
}

export async function getProduct(slug: string): Promise<Product | undefined> {
  return products.find((p) => p.slug === slug);
}

export async function getProductsBySlugs(slugs: string[]): Promise<Product[]> {
  return slugs.map((s) => products.find((p) => p.slug === s)).filter((p): p is Product => Boolean(p));
}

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
  method?: DeliveryMethod;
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

/** Pure so it can be unit-tested and shared by the shop, category and search views. */
export function filterAndSort(all: Product[], opts: ListingOptions = {}): Product[] {
  const result = all.filter(
    (p) =>
      (!opts.category || p.category === opts.category) &&
      (!opts.method || p.delivery.method === opts.method) &&
      (!opts.inStockOnly || isInStock(p)) &&
      (!opts.query || matchesQuery(p, opts.query)),
  );
  const price = (p: Product) => cheapestPlan(p).priceCents;
  const cmp: Record<SortKey, (a: Product, b: Product) => number> = {
    featured: (a, b) => Number(b.featured) - Number(a.featured) || Number(isInStock(b)) - Number(isInStock(a)) || a.title.localeCompare(b.title),
    "price-asc": (a, b) => price(a) - price(b),
    "price-desc": (a, b) => price(b) - price(a),
    saving: (a, b) => (bestSaving(b) ?? 0) - (bestSaving(a) ?? 0),
    name: (a, b) => a.title.localeCompare(b.title),
  };
  return result.sort(cmp[opts.sort ?? "featured"]);
}
