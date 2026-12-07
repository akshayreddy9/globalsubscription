import type { Metadata } from "next";
import { PageTitle } from "@/components/admin/kit";
import { RedirectsManager } from "@/components/admin/redirects-manager";
import { readProducts, readRedirects } from "@/lib/db/repo";

export const metadata: Metadata = { title: "Redirects" };

export default async function RedirectsPage() {
  const [redirects, rows] = await Promise.all([readRedirects(), readProducts({ includeInactive: true })]);
  return (
    <>
      <PageTitle title="Redirects" description="Keep old product links working so you never lose visitors or search rankings." />
      <RedirectsManager redirects={redirects} products={rows.map((r) => ({ slug: r.product.slug, title: r.product.title }))} />
    </>
  );
}
