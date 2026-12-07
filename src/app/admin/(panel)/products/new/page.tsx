import type { Metadata } from "next";
import Link from "next/link";
import { PageTitle } from "@/components/admin/kit";
import { ProductForm } from "@/components/admin/product-form";
import { blankDraft } from "@/lib/admin/drafts";
import { readCategories, readProducts } from "@/lib/db/repo";

export const metadata: Metadata = { title: "New product" };

export default async function NewProductPage() {
  const [categories, rows] = await Promise.all([readCategories(), readProducts({ includeInactive: true })]);
  if (categories.length === 0)
    return (
      <PageTitle
        title="New product"
        description="Create a category first — every product belongs to one."
        actions={
          <Link href="/admin/categories/new" className="btn btn-primary">
            + New category
          </Link>
        }
      />
    );
  return (
    <>
      <PageTitle title="New product" description="New products start hidden. Switch on “Live” when it's ready to sell." actions={<Link href="/admin/products" className="btn btn-ghost">← All products</Link>} />
      <ProductForm isNew initial={blankDraft(categories[0].slug)} categories={categories} allProducts={rows.map((r) => ({ slug: r.product.slug, title: r.product.title }))} />
    </>
  );
}
