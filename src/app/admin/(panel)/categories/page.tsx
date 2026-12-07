import type { Metadata } from "next";
import Link from "next/link";
import { PageTitle } from "@/components/admin/kit";
import { SortableList } from "@/components/admin/sortable-list";
import { readCategories, readProducts } from "@/lib/db/repo";

export const metadata: Metadata = { title: "Categories" };

export default async function CategoriesPage() {
  const [categories, rows] = await Promise.all([readCategories(), readProducts({ includeInactive: true })]);
  const count = (slug: string) => rows.filter((r) => r.product.category === slug).length;
  return (
    <>
      <PageTitle title="Categories" description="The order here is the order in the store menu and on the homepage." actions={<Link href="/admin/categories/new" className="btn btn-primary">+ New category</Link>} />
      <SortableList
        table="categories"
        items={categories.map((c) => ({ key: c.slug, href: `/admin/categories/${c.slug}`, title: c.name, swatch: c.hue, meta: `${count(c.slug)} product(s) · /category/${c.slug} · ${c.blurb}` }))}
      />
    </>
  );
}
