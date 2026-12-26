import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Badge, PageTitle } from "@/components/admin/kit";
import { ProductForm } from "@/components/admin/product-form";
import { toDraft } from "@/lib/admin/drafts";
import { readCategories, readProductById, readProducts } from "@/lib/db/repo";

export const metadata: Metadata = { title: "Edit product" };

export default async function EditProductPage({ params, searchParams }: PageProps<"/admin/products/[id]">) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const [row, categories, rows] = await Promise.all([readProductById(id), readCategories(), readProducts({ includeInactive: true })]);
  if (!row) notFound();
  return (
    <>
      <PageTitle
        title={row.product.title}
        description={`Last updated ${row.product.updatedAt}. Changes go live as soon as you save.`}
        actions={
          <>
            {row.active ? <Badge tone="good">Live</Badge> : <Badge>Hidden</Badge>}
            <Link href="/admin/products" className="btn btn-ghost">
              ← All products
            </Link>
          </>
        }
      />
      {sp.created && <p className="mb-5 rounded-xl border border-good/30 bg-good/10 px-4 py-3 text-sm text-good">{row.active ? "Product created. It is live on the store." : "Product created. It is hidden: switch on “Live” and save when you're ready to sell it."}</p>}
      <ProductForm key={row.product.id} initial={toDraft(row.product, row.active)} categories={categories} allProducts={rows.map((r) => ({ slug: r.product.slug, title: r.product.title }))} isNew={false} />
    </>
  );
}
