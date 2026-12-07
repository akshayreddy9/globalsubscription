import type { Metadata } from "next";
import Link from "next/link";
import { Badge, PageTitle } from "@/components/admin/kit";
import { SortableList } from "@/components/admin/sortable-list";
import { readPolicies } from "@/lib/db/repo";

export const metadata: Metadata = { title: "Policies" };

export default async function PoliciesPage() {
  const policies = await readPolicies();
  return (
    <>
      <PageTitle title="Policies" description="Refunds, delivery, privacy and terms. Draft policies show a notice and stay out of search results until marked reviewed." actions={<Link href="/admin/policies/new" className="btn btn-primary">+ New policy</Link>} />
      <SortableList
        table="policies"
        items={policies.map((p) => ({ key: p.slug, href: `/admin/policies/${p.slug}`, title: p.title, badge: p.reviewed ? <Badge tone="good">Reviewed</Badge> : <Badge tone="warn">Draft</Badge>, meta: `/policies/${p.slug} · updated ${p.updated} · ${p.summary}` }))}
      />
    </>
  );
}
