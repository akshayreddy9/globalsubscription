import Link from "next/link";
import { filterAndSort, isSortKey, listCategories, type CategorySlug, type ListingOptions, type Product, type SortKey } from "@/lib/catalog";
import { paths } from "@/lib/seo";
import { ProductGrid } from "./product-card";
import { Icon } from "./ui";

/*
 * Server-rendered listing with sort and filter links. Query-string variants canonicalise to the
 * clean page URL (set in each page's metadata) and the links are nofollow, so crawlers never
 * explore filter combinations.
 */

export type ListingState = Pick<ListingOptions, "sort" | "popular" | "inStockOnly" | "query">;

export function parseListingState(sp: Record<string, string | string[] | undefined>): ListingState {
  const one = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : undefined);
  const sort = one("sort");
  const q = one("q")?.trim().slice(0, 100);
  return {
    sort: isSortKey(sort) ? sort : undefined,
    popular: one("popular") === "1" || undefined,
    inStockOnly: one("stock") === "1" || undefined,
    query: q || undefined,
  };
}

function hrefFor(base: string, state: ListingState, patch: Partial<ListingState>): string {
  const next = { ...state, ...patch };
  const q = new URLSearchParams();
  if (next.query) q.set("q", next.query);
  if (next.sort && next.sort !== "featured") q.set("sort", next.sort);
  if (next.popular) q.set("popular", "1");
  if (next.inStockOnly) q.set("stock", "1");
  const s = q.toString();
  return s ? `${base}?${s}` : base;
}

const SORTS: { key: SortKey; label: string }[] = [
  { key: "featured", label: "Featured" },
  { key: "saving", label: "Biggest saving" },
  { key: "price-asc", label: "Price ↑" },
  { key: "price-desc", label: "Price ↓" },
  { key: "name", label: "A–Z" },
];

export async function Listing({ all, base, state, category }: { all: Product[]; base: string; state: ListingState; category?: CategorySlug }) {
  const products = filterAndSort(all, { ...state, category });
  // Only categories that have something in them.
  const categories = (await listCategories()).filter((c) => all.some((p) => p.category === c.slug));
  const pill = (active: boolean) => `chip shrink-0 px-3.5 py-1.5 text-sm whitespace-nowrap ${active ? "border-lime bg-lime text-lime-ink" : "hover:border-edge-2 hover:text-fg"}`;
  const activeSort = state.sort ?? "featured";
  const filtered = Boolean(state.popular || state.inStockOnly || state.query);
  // Category chips keep the current sort and filters, but move to that category's own page.
  const carry = { ...state, popular: undefined };

  return (
    <>
      {/* Keeps the heading order right for search engines and screen readers: h1, h2, then a card's h3. */}
      <h2 className="sr-only">Choose a subscription</h2>
      <div className="flex flex-col gap-3 py-6">
        {/* One swipeable row on phones; wraps on wider screens. */}
        <div className="-mx-4 flex items-center gap-2 overflow-x-auto px-4 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0 [&::-webkit-scrollbar]:hidden" role="group" aria-label="Browse by type">
          <Link rel="nofollow" href={hrefFor(paths.shop(), carry, {})} className={pill(!category && !state.popular)}>
            All
          </Link>
          <Link rel="nofollow" href={hrefFor(paths.shop(), { ...state, popular: true }, {})} className={pill(!category && Boolean(state.popular))}>
            ★ Popular
          </Link>
          {categories.map((c) => (
            <Link key={c.slug} href={hrefFor(paths.category(c.slug), carry, {})} className={pill(category === c.slug)}>
              {c.name}
            </Link>
          ))}
          <Link rel="nofollow" href={hrefFor(base, state, { inStockOnly: state.inStockOnly ? undefined : true })} className={pill(Boolean(state.inStockOnly))}>
            {state.inStockOnly ? "✓ " : ""}In stock
          </Link>
        </div>
        <div className="-mx-4 overflow-x-auto px-4 [scrollbar-width:none] sm:mx-0 sm:px-0 [&::-webkit-scrollbar]:hidden">
        <div className="inline-flex items-center gap-1 rounded-full border border-edge bg-panel p-1 text-sm whitespace-nowrap" role="group" aria-label="Sort">
          {SORTS.map((s) => (
            <Link
              key={s.key}
              rel="nofollow"
              href={hrefFor(base, state, { sort: s.key })}
              aria-current={s.key === activeSort ? "true" : undefined}
              className={`rounded-full px-3 py-1.5 font-medium ${s.key === activeSort ? "bg-panel-2 text-fg" : "text-fg-3 hover:text-fg"}`}
            >
              {s.label}
            </Link>
          ))}
        </div>
        </div>
      </div>
      <p className="mb-5 text-sm text-fg-3">
        {state.query && (
          <>
            Results for “<span className="text-fg">{state.query}</span>” ·{" "}
          </>
        )}
        {products.length} {products.length === 1 ? "subscription" : "subscriptions"}
        {filtered && (
          <>
            {" · "}
            <Link href={base} className="text-lime hover:underline">
              Clear filters
            </Link>
          </>
        )}
      </p>
      {products.length > 0 ? (
        <ProductGrid products={products} />
      ) : (
        <div className="card p-12 text-center">
          <Icon name="search" className="mx-auto size-8 text-fg-3" />
          <p className="mt-4 font-semibold">Nothing matches{state.query ? ` “${state.query}”` : " these filters"}.</p>
          <p className="mt-2 text-sm text-fg-2">Try a brand name like YouTube, Spotify or Microsoft — or message us and we&apos;ll check if we can supply it.</p>
          <Link href={base} className="btn btn-ghost mt-6">
            Clear search
          </Link>
        </div>
      )}
    </>
  );
}
