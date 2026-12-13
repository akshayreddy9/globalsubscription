import type { Metadata } from "next";
import { Suspense } from "react";
import { Listing, parseListingState } from "@/components/listing";
import { SearchForm } from "@/components/site-chrome";
import { JsonLd, PageHeader } from "@/components/ui";
import { filterAndSort, listProducts } from "@/lib/catalog";
import { breadcrumbLd, itemListLd, paths } from "@/lib/seo";

export const metadata: Metadata = {
  title: "All Subscriptions — Streaming, Music, AI & Software",
  description: "Browse every premium subscription we sell: streaming, music, AI tools, productivity and VPN. Per-plan pricing, country availability and delivery time on every product.",
  // Search, sort and filter variants all consolidate here.
  alternates: { canonical: paths.shop() },
};

export default async function ShopPage({ searchParams }: PageProps<"/shop">) {
  const all = await listProducts();
  return (
    <>
      <JsonLd data={breadcrumbLd([{ name: "Home", path: "/" }, { name: "All subscriptions", path: paths.shop() }])} />
      <JsonLd data={itemListLd(filterAndSort(all))} />
      <PageHeader eyebrow="Shop" title="All subscriptions" intro="Every service we sell, set up on your own account by our team. The official price and your discount are shown on every plan.">
        <div className="mb-8 max-w-xl">
          <Suspense fallback={<SearchForm size="lg" />}>
            {searchParams.then((sp) => (
              <SearchForm size="lg" defaultValue={typeof sp.q === "string" ? sp.q : undefined} />
            ))}
          </Suspense>
        </div>
      </PageHeader>
      <div className="container-x">
        <Suspense fallback={<Listing all={all} base={paths.shop()} state={{}} />}>
          {searchParams.then((sp) => (
            <Listing all={all} base={paths.shop()} state={parseListingState(sp)} />
          ))}
        </Suspense>
      </div>
    </>
  );
}
