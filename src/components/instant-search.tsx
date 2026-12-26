"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { createContext, useContext, useId, useMemo, useRef, useState, type ReactNode } from "react";
import { search, type SearchItem } from "@/lib/search";
import { Price } from "./prefs";
import { Icon } from "./ui";

/*
 * Search box with an instant results dropdown (products + categories) and full keyboard
 * support. Without JavaScript it is a plain GET form to /shop?q=…, so nothing breaks.
 */

const SearchIndexContext = createContext<SearchItem[]>([]);

export type { SearchItem };

/** The catalog as the browser knows it: also used to count only what's still sold in the cart. */
export function useSearchItems(): SearchItem[] {
  return useContext(SearchIndexContext);
}

export function SearchIndexProvider({ items, children }: { items: SearchItem[]; children: ReactNode }) {
  return <SearchIndexContext.Provider value={items}>{children}</SearchIndexContext.Provider>;
}

export function SearchForm({ defaultValue, size = "md" }: { defaultValue?: string; size?: "md" | "lg" }) {
  const lg = size === "lg";
  const items = useContext(SearchIndexContext);
  const router = useRouter();
  const id = useId();
  const listId = `${id}-results`;
  const [query, setQuery] = useState(defaultValue ?? "");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const blurTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const results = useMemo(() => search(items, query), [items, query]);
  const showList = open && query.trim().length > 0 && items.length > 0;
  // Last row is always "see all results", so the dropdown is never a dead end.
  const rowCount = results.length + 1;
  const allHref = `/shop?q=${encodeURIComponent(query.trim())}`;

  function go(href: string) {
    setOpen(false);
    router.push(href);
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (!showList) {
      if (e.key === "ArrowDown" && query.trim()) setOpen(true);
      return;
    }
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((a) => (a + 1) % rowCount);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((a) => (a <= 0 ? rowCount - 1 : a - 1));
    } else if (e.key === "Escape") {
      setOpen(false);
      setActive(-1);
    } else if (e.key === "Enter" && active >= 0) {
      e.preventDefault();
      go(active < results.length ? results[active].href : allHref);
    }
  }

  return (
    <form
      action="/shop"
      role="search"
      className="relative w-full"
      onBlur={() => {
        blurTimer.current = setTimeout(() => setOpen(false), 120);
      }}
      onFocus={() => clearTimeout(blurTimer.current)}
    >
      <label htmlFor={`${id}-q`} className="sr-only">
        Search subscriptions
      </label>
      <Icon name="search" className={`pointer-events-none absolute top-1/2 -translate-y-1/2 text-fg-3 ${lg ? "left-5 size-5" : "left-4 size-4"}`} />
      <input
        id={`${id}-q`}
        name="q"
        type="search"
        autoComplete="off"
        role="combobox"
        aria-expanded={showList}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={showList && active >= 0 ? `${id}-opt-${active}` : undefined}
        value={query}
        onChange={(e) => {
          setQuery(e.target.value);
          setOpen(true);
          setActive(-1);
        }}
        onFocus={() => setOpen(true)}
        onKeyDown={onKeyDown}
        placeholder={lg ? "Search YouTube Premium, Spotify, Microsoft 365…" : "Search subscriptions"}
        className={`w-full rounded-full border border-edge-2 bg-panel text-fg placeholder:text-fg-3 focus:border-lime focus:outline-none ${lg ? "h-14 pr-32 pl-13 text-base" : "h-10 pr-4 pl-10 text-sm"}`}
      />
      {lg && (
        <button type="submit" className="btn btn-primary absolute top-1.5 right-1.5 h-11">
          Search
        </button>
      )}

      {showList && (
        <div className="absolute inset-x-0 top-full z-50 mt-2 overflow-hidden rounded-2xl border border-edge-2 bg-panel/95 shadow-2xl shadow-black/60 backdrop-blur-xl">
          <ul id={listId} role="listbox" aria-label="Search suggestions" className="max-h-[min(26rem,60dvh)] overflow-y-auto p-1.5">
            {results.length === 0 && <li className="px-3 py-3 text-sm text-fg-3">No match — try another word, or see all results.</li>}
            {results.map((r, i) => (
              <li key={r.href} id={`${id}-opt-${i}`} role="option" aria-selected={active === i}>
                <Link
                  href={r.href}
                  onClick={() => setOpen(false)}
                  onMouseEnter={() => setActive(i)}
                  className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-left transition ${active === i ? "bg-panel-2" : ""}`}
                >
                  <span aria-hidden className="grid size-8 shrink-0 place-items-center rounded-lg font-display text-xs font-bold" style={{ background: r.hue ?? "var(--color-lime)", color: r.ink ?? "var(--color-night)" }}>
                    {r.kind === "category" ? <Icon name="box" className="size-4" /> : r.title.slice(0, 1)}
                  </span>
                  <span className="grid min-w-0 flex-1">
                    <span className="truncate text-sm font-semibold text-fg">{r.title}</span>
                    <span className="truncate text-xs text-fg-3">{r.kind === "category" ? "Category" : r.meta}</span>
                  </span>
                  {r.kind === "product" &&
                    (r.inStock ? (
                      r.priceCents !== undefined && (
                        <span className="shrink-0 text-right text-xs text-fg-3">
                          from <Price cents={r.priceCents} className="font-mono text-sm font-semibold text-lime" />
                        </span>
                      )
                    ) : (
                      <span className="shrink-0 text-xs font-semibold text-bad">Out of stock</span>
                    ))}
                </Link>
              </li>
            ))}
            <li id={`${id}-opt-${results.length}`} role="option" aria-selected={active === results.length}>
              <Link
                href={allHref}
                onClick={() => setOpen(false)}
                onMouseEnter={() => setActive(results.length)}
                className={`mt-1 flex items-center justify-between gap-3 rounded-xl border-t border-edge px-3 py-2.5 text-sm font-semibold text-fg-2 transition ${active === results.length ? "bg-panel-2 text-fg" : ""}`}
              >
                <span className="truncate">See all results for “{query.trim()}”</span>
                <Icon name="arrow" className="size-4 shrink-0" />
              </Link>
            </li>
          </ul>
        </div>
      )}
    </form>
  );
}
