import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Listing, parseListingState } from "@/components/listing";
import { Breadcrumbs, FaqList, JsonLd, PageHeader } from "@/components/ui";
import { filterAndSort, getCategory, listCategories, listProducts } from "@/lib/catalog";
import { getSettings } from "@/lib/data";
import { breadcrumbLd, faqLd, itemListLd, openGraphBase, paths } from "@/lib/seo";

export async function generateStaticParams() {
  return (await listCategories()).map((c) => ({ slug: c.slug }));
}

async function resolve(params: PageProps<"/category/[slug]">["params"]) {
  const category = await getCategory((await params).slug);
  if (!category) notFound();
  return category;
}

export async function generateMetadata({ params }: PageProps<"/category/[slug]">): Promise<Metadata> {
  const [category, settings] = await Promise.all([resolve(params), getSettings()]);
  return {
    title: category.seoTitle,
    description: category.seoDescription,
    alternates: { canonical: paths.category(category.slug) },
    openGraph: { ...openGraphBase(settings), title: category.seoTitle, description: category.seoDescription, url: paths.category(category.slug) },
  };
}

export default async function CategoryPage({ params, searchParams }: PageProps<"/category/[slug]">) {
  const category = await resolve(params);
  const all = await listProducts();
  const base = paths.category(category.slug);
  const crumbs = [
    { name: "Home", path: "/" },
    { name: "All subscriptions", path: paths.shop() },
    { name: category.name, path: base },
  ];

  return (
    <>
      <JsonLd data={breadcrumbLd(crumbs)} />
      <JsonLd data={itemListLd(filterAndSort(all, { category: category.slug }))} />
      <JsonLd data={faqLd(category.faqs)} />
      <div className="relative isolate overflow-x-clip">
        <div aria-hidden className="absolute -top-32 left-1/4 -z-10 size-[30rem] rounded-full opacity-20 blur-[110px]" style={{ background: category.hue }} />
        <PageHeader eyebrow={category.blurb} title={`${category.name} subscriptions`} intro={category.intro}>
          <div className="mb-6">
            <Breadcrumbs items={crumbs.map((c, i) => ({ name: c.name, href: i < crumbs.length - 1 ? c.path : undefined }))} />
          </div>
        </PageHeader>
      </div>
      <div className="container-x">
        <Suspense fallback={<Listing all={all} base={base} state={{}} category={category.slug} />}>
          {searchParams.then((sp) => (
            <Listing all={all} base={base} state={parseListingState(sp)} category={category.slug} />
          ))}
        </Suspense>
        {category.faqs.length > 0 && (
          <section aria-labelledby="cat-faq" className="mt-20 grid gap-8 lg:grid-cols-[1fr_1.6fr]">
            <h2 id="cat-faq" className="text-2xl font-extrabold">
              {category.name}: common questions
            </h2>
            <FaqList faqs={category.faqs} />
          </section>
        )}
      </div>
    </>
  );
}
