import type { Metadata } from "next";
import { PageTitle } from "@/components/admin/kit";
import { RedirectsManager } from "@/components/admin/redirects-manager";
import { readPageRedirects, readProducts, readRedirects } from "@/lib/db/repo";

export const metadata: Metadata = { title: "Redirects" };

export default async function RedirectsPage() {
  const [redirects, pages, rows] = await Promise.all([readRedirects(), readPageRedirects(), readProducts({ includeInactive: true })]);
  return (
    <>
      <PageTitle title="Redirects" description="Keep old links working so you never lose visitors or search rankings." />
      <RedirectsManager redirects={redirects} pages={Object.entries(pages).flatMap(([section, list]) => Object.entries(list).map(([from, to]) => ({ from: `/${section}/${from}`, to: `/${section}/${to}` })))} products={rows.map((r) => ({ slug: r.product.slug, title: r.product.title }))} />
    </>
  );
}
