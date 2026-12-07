import type { Metadata } from "next";
import Link from "next/link";
import { CategoryForm } from "@/components/admin/category-form";
import { PageTitle } from "@/components/admin/kit";

export const metadata: Metadata = { title: "New category" };

export default function NewCategoryPage() {
  return (
    <>
      <PageTitle title="New category" actions={<Link href="/admin/categories" className="btn btn-ghost">← All categories</Link>} />
      <CategoryForm isNew productCount={0} initial={{ slug: "", name: "", blurb: "", intro: "", hue: "#59c3ff", seoTitle: "", seoDescription: "", faqs: [] }} />
    </>
  );
}
