import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CategoryForm } from "@/components/admin/category-form";
import { PageTitle } from "@/components/admin/kit";
import { readCategories, readProducts } from "@/lib/db/repo";

export const metadata: Metadata = { title: "Edit category" };

export default async function EditCategoryPage({ params }: PageProps<"/admin/categories/[slug]">) {
  const { slug } = await params;
  const [categories, rows] = await Promise.all([readCategories(), readProducts({ includeInactive: true })]);
  const category = categories.find((c) => c.slug === slug);
  if (!category) notFound();
  const count = rows.filter((r) => r.product.category === slug).length;
  return (
    <>
      <PageTitle title={category.name} description={`${count} product(s) in this category.`} actions={<Link href="/admin/categories" className="btn btn-ghost">← All categories</Link>} />
      <CategoryForm key={category.slug} initial={category} isNew={false} productCount={count} />
    </>
  );
}
