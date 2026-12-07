import type { Metadata } from "next";
import Link from "next/link";
import { PageTitle } from "@/components/admin/kit";
import { PolicyForm } from "@/components/admin/policy-form";

export const metadata: Metadata = { title: "New policy" };

export default function NewPolicyPage() {
  return (
    <>
      <PageTitle title="New policy" actions={<Link href="/admin/policies" className="btn btn-ghost">← All policies</Link>} />
      <PolicyForm isNew initial={{ slug: "", title: "", summary: "", reviewed: false, updated: "", sections: [{ heading: "", body: [] }] }} />
    </>
  );
}
