import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PageTitle } from "@/components/admin/kit";
import { PolicyForm } from "@/components/admin/policy-form";
import { readPolicies } from "@/lib/db/repo";

export const metadata: Metadata = { title: "Edit policy" };

export default async function EditPolicyPage({ params }: PageProps<"/admin/policies/[slug]">) {
  const { slug } = await params;
  const policy = (await readPolicies()).find((p) => p.slug === slug);
  if (!policy) notFound();
  return (
    <>
      <PageTitle title={policy.title} description={`Last updated ${policy.updated}.`} actions={<Link href="/admin/policies" className="btn btn-ghost">← All policies</Link>} />
      <PolicyForm key={policy.slug} initial={policy} isNew={false} />
    </>
  );
}
