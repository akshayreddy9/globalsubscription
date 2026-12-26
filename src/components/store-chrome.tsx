import { Suspense, type ReactNode } from "react";
import { cheapestPlan, isInStock, listCategories, listProducts } from "@/lib/catalog";
import { paths } from "@/lib/seo";
import { ChatFab } from "./chat-fab";
import { SearchIndexProvider, type SearchItem } from "./instant-search";
import { SiteFooter, SiteHeader } from "./site-chrome";

/** Storefront frame: skip link, header, footer and chat button. The admin area has its own. */
export async function StoreChrome({ children }: { children: ReactNode }) {
  const [products, categories] = await Promise.all([listProducts(), listCategories()]);
  const catName = Object.fromEntries(categories.map((c) => [c.slug, c.name]));
  // Only the fields the search dropdown and the cart count need are sent to the browser.
  const index: SearchItem[] = [
    ...products.map((p) => ({
      kind: "product" as const,
      href: paths.product(p.slug),
      title: p.title,
      meta: [p.brand, catName[p.category]].filter(Boolean).join(" · "),
      priceCents: cheapestPlan(p).priceCents,
      inStock: isInStock(p),
      plans: p.plans.map((plan) => plan.id),
      hue: `linear-gradient(135deg, ${p.art.from}, ${p.art.to})`,
      ink: p.art.ink,
    })),
    ...categories.map((c) => ({ kind: "category" as const, href: paths.category(c.slug), title: c.name, meta: c.blurb, hue: c.hue })),
  ];
  return (
    <SearchIndexProvider items={index}>
      <a href="#main" className="sr-only z-50 rounded-full bg-lime px-4 py-2 text-lime-ink focus:not-sr-only focus:fixed focus:top-3 focus:left-3">
        Skip to content
      </a>
      <SiteHeader />
      <main id="main" className="flex-1">
        {children}
      </main>
      <SiteFooter />
      {/* Room below the footer on phones so the floating chat button never covers the last lines. */}
      <div aria-hidden className="h-20 sm:hidden" />
      {/* ChatFab reads the URL (usePathname), so it must sit in Suspense or pages fail to regenerate. */}
      <Suspense fallback={null}>
        <ChatFab />
      </Suspense>
    </SearchIndexProvider>
  );
}
