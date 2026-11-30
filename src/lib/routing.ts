import { categories, products } from "@/lib/catalog/seed";
import { policies } from "@/lib/content";
import { productSlugRedirects } from "@/lib/redirects";

/**
 * Decides, before rendering, whether a dynamic URL exists, must redirect, or is a 404.
 * Pages are partially prerendered, so once their shell streams they can no longer change the
 * HTTP status — the proxy uses this to return real 404s and 308s instead.
 */
export type RouteResolution = { kind: "ok" } | { kind: "redirect"; location: string } | { kind: "not_found" };

const DYNAMIC: Record<string, (slug: string) => RouteResolution> = {
  category: (slug) => (categories.some((c) => c.slug === slug) ? { kind: "ok" } : { kind: "not_found" }),
  policies: (slug) => (policies.some((p) => p.slug === slug) ? { kind: "ok" } : { kind: "not_found" }),
  product: (slug) => {
    if (products.some((p) => p.slug === slug)) return { kind: "ok" };
    const moved = productSlugRedirects[slug];
    return moved ? { kind: "redirect", location: `/product/${moved}` } : { kind: "not_found" };
  },
};

/** Static pages are matched by the router itself; only the dynamic sections need checking. */
export function resolveRoute(pathname: string): RouteResolution {
  if (pathname.length > 1 && pathname.endsWith("/")) return { kind: "redirect", location: pathname.replace(/\/+$/, "") };
  const [section, slug, ...rest] = pathname.split("/").filter(Boolean);
  const check = section ? DYNAMIC[section] : undefined;
  if (!check) return { kind: "ok" };
  if (!slug || rest.length > 0) return { kind: "not_found" };
  return check(slug);
}
