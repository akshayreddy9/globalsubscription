import type { Metadata } from "next";
import { ContentForm } from "@/components/admin/content-form";
import { PageTitle } from "@/components/admin/kit";
import { readContent } from "@/lib/db/repo";

export const metadata: Metadata = { title: "Home & FAQs" };

export default async function ContentPage() {
  const content = await readContent();
  return (
    <>
      <PageTitle title="Home & FAQs" description="Trust points and frequently asked questions. The homepage headline lives in Store settings → Homepage." />
      <ContentForm initial={content} />
    </>
  );
}
