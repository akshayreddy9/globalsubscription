/**
 * Decides, before rendering, whether a dynamic URL exists, must redirect, or is a 404.
 * Pages are partially prerendered, so once their shell streams they can no longer change the
 * HTTP status — the proxy uses this to return real 404s and 308s instead.
 * Pure: the caller supplies what exists (see src/lib/route-index.ts).
 */
export type RouteResolution = { kind: "ok" } | { kind: "redirect"; location: string } | { kind: "not_found" };

export interface RouteIndex {
  products: Set<string>;
  categories: Set<string>;
  policies: Set<string>;
  /** Guides visitors may see: drafts are left out, so they are 404s. */
  guides: Set<string>;
  /** Old product slug → current slug. */
  redirects: Record<string, string>;
  /** Old category and policy slugs → current slug. */
  pageRedirects: { category: Record<string, string>; policies: Record<string, string> };
}

function page(section: "category" | "policies", slug: string, exists: Set<string>, idx: RouteIndex): RouteResolution {
  if (exists.has(slug)) return { kind: "ok" };
  const moved = Object.hasOwn(idx.pageRedirects[section], slug) ? idx.pageRedirects[section][slug] : undefined;
  return moved && exists.has(moved) ? { kind: "redirect", location: `/${section}/${moved}` } : { kind: "not_found" };
}

function check(section: string, slug: string, idx: RouteIndex): RouteResolution | undefined {
  switch (section) {
    case "category":
      return page("category", slug, idx.categories, idx);
    case "policies":
      return page("policies", slug, idx.policies, idx);
    case "guides":
      return { kind: idx.guides.has(slug) ? "ok" : "not_found" };
    case "product": {
      if (idx.products.has(slug)) return { kind: "ok" };
      const moved = idx.redirects[slug];
      return moved && idx.products.has(moved) ? { kind: "redirect", location: `/product/${moved}` } : { kind: "not_found" };
    }
    default:
      return undefined;
  }
}

/** Static pages are matched by the router itself; only the dynamic sections need checking. */
export function resolveRoute(pathname: string, idx: RouteIndex): RouteResolution {
  if (pathname.length > 1 && pathname.endsWith("/")) return { kind: "redirect", location: pathname.replace(/\/+$/, "") };
  const [section, slug, ...rest] = pathname.split("/").filter(Boolean);
  if (!section || !["category", "policies", "product", "guides"].includes(section)) return { kind: "ok" };
  if (section === "guides" && !slug) return { kind: idx.guides.size ? "ok" : "not_found" };
  if (!slug) return { kind: "not_found" };
  // A generated share image (/product/x/opengraph-image or /share-image) lives under its page; it exists when the page does.
  const isShareImage = rest.length === 1 && /^(opengraph|twitter|share)-image/.test(rest[0]);
  if (rest.length > 0 && !isShareImage) return { kind: "not_found" };
  const result = check(section, decodeURIComponent(slug), idx) ?? { kind: "ok" };
  return isShareImage && result.kind === "redirect" ? { kind: "redirect", location: `${result.location}/${rest[0]}` } : result;
}
