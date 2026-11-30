import Link from "next/link";
import { deliveryLabels, filterAndSort, isSortKey, type CategorySlug, type DeliveryMethod, type ListingOptions, type Product, type SortKey } from "@/lib/catalog";
import { ProductGrid } from "./product-card";
import { Icon } from "./ui";

/*
 * Server-rendered listing with sort and filter links. Query-string variants canonicalise to the
 * clean page URL (set in each page's metadata) and the links are nofollow, so crawlers never
 * explore filter combinations.
 */

export type ListingState = Pick<ListingOptions, "sort" | "method" | "inStockOnly" | "query">;

export function parseListingState(sp: Record<string, string | string[] | undefined>): ListingState {
  const one = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : undefined);
  const sort = one("sort");
  const method = one("method");
  const q = one("q")?.trim().slice(0, 100);
  return {
    sort: isSortKey(sort) ? sort : undefined,
    method: method && method in deliveryLabels ? (method as DeliveryMethod) : undefined,
    inStockOnly: one("stock") === "1" || undefined,
    query: q || undefined,
  };
}

function hrefFor(base: string, state: ListingState, patch: Partial<ListingState>): string {
  const next = { ...state, ...patch };
  const q = new URLSearchParams();
  if (next.query) q.set("q", next.query);
  if (next.sort && next.sort !== "featured") q.set("sort", next.sort);
  if (next.method) q.set("method", next.method);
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

export function Listing({ all, base, state, category }: { all: Product[]; base: string; state: ListingState; category?: CategorySlug }) {
  const products = filterAndSort(all, { ...state, category });
  const methods = [...new Set(filterAndSort(all, { category }).map((p) => p.delivery.method))];
  const pill = (active: boolean) => `chip px-3.5 py-1.5 text-sm ${active ? "border-lime bg-lime text-lime-ink" : "hover:border-edge-2 hover:text-fg"}`;
  const activeSort = state.sort ?? "featured";
  const filtered = Boolean(state.method || state.inStockOnly || state.query);

  return (
    <>
      <div className="flex flex-col gap-4 py-6 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filter">
          <Link rel="nofollow" href={hrefFor(base, state, { method: undefined, inStockOnly: undefined })} className={pill(!state.method && !state.inStockOnly)}>
            All
          </Link>
          {methods.map((m) => (
            <Link key={m} rel="nofollow" href={hrefFor(base, state, { method: state.method === m ? undefined : m })} className={pill(state.method === m)}>
              {deliveryLabels[m].short}
            </Link>
          ))}
          <Link rel="nofollow" href={hrefFor(base, state, { inStockOnly: state.inStockOnly ? undefined : true })} className={pill(Boolean(state.inStockOnly))}>
            In stock
          </Link>
        </div>
        <div className="flex flex-wrap items-center gap-1 rounded-full border border-edge bg-panel p-1 text-sm" role="group" aria-label="Sort">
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
