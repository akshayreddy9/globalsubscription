import { readCategories, readPageRedirects, readPolicies, readProducts, readRedirects } from "@/lib/db/repo";
import { publicGuides } from "@/lib/guides";
import type { RouteIndex } from "./routing";

/*
 * What exists, for the proxy's 404/redirect decisions. The proxy can't use the page cache,
 * so this keeps a short in-memory copy (a few seconds) that admin saves clear immediately.
 */

const TTL_MS = 5_000;
let cached: { at: number; value: Promise<RouteIndex> } | null = null;

export function getRouteIndex(): Promise<RouteIndex> {
  if (cached && Date.now() - cached.at < TTL_MS) return cached.value;
  const value = (async () => {
    const [products, categories, policies, redirects, pageRedirects] = await Promise.all([readProducts(), readCategories(), readPolicies(), readRedirects(), readPageRedirects()]);
    return {
      products: new Set(products.map((r) => r.product.slug)),
      categories: new Set(categories.map((c) => c.slug)),
      policies: new Set(policies.map((p) => p.slug)),
      guides: new Set(publicGuides().map((g) => g.slug)),
      redirects,
      pageRedirects,
    };
  })();
  value.catch(() => {
    cached = null;
  });
  cached = { at: Date.now(), value };
  return value;
}

/** Called after admin writes that add, rename or remove pages. */
export function clearRouteIndex() {
  cached = null;
}
