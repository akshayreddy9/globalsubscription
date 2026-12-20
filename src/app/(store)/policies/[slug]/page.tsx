import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Breadcrumbs } from "@/components/ui";
import { getPolicy, listPolicies } from "@/lib/data";
import { paths } from "@/lib/seo";

export async function generateStaticParams() {
  return (await listPolicies()).map((p) => ({ slug: p.slug }));
}

async function resolve(params: PageProps<"/policies/[slug]">["params"]) {
  const policy = await getPolicy((await params).slug);
  if (!policy) notFound();
  return policy;
}

export async function generateMetadata({ params }: PageProps<"/policies/[slug]">): Promise<Metadata> {
  const policy = await resolve(params);
  return {
    title: policy.title,
    description: policy.summary,
    alternates: { canonical: paths.policy(policy.slug) },
    // Unreviewed legal drafts must not be indexed.
    robots: policy.reviewed ? undefined : { index: false, follow: true },
  };
}

export default async function PolicyPage({ params }: PageProps<"/policies/[slug]">) {
  const policy = await resolve(params);
  return (
    <div className="container-x max-w-3xl pt-10">
      <Breadcrumbs items={[{ name: "Home", href: "/" }, { name: "Help", href: paths.help() }, { name: policy.title }]} />
      <h1 className="mt-6 text-3xl font-extrabold sm:text-4xl">{policy.title}</h1>
      <p className="mt-3 text-sm text-fg-3">
        Last updated {new Intl.DateTimeFormat("en-GB", { dateStyle: "long", timeZone: "UTC" }).format(new Date(`${policy.updated}T00:00:00Z`))}
      </p>
      {!policy.reviewed && <p className="mt-6 rounded-xl border border-coral/40 bg-coral/10 px-4 py-3 text-sm text-fg">Draft — this policy hasn&apos;t had legal review yet and may change before launch.</p>}
      <div className="mt-10 space-y-10">
        {policy.sections.map((s) => (
          <section key={s.heading}>
            <h2 className="mb-3 text-xl font-extrabold">{s.heading}</h2>
            <div className="prose-store">
              {s.body.map((p) => (
                <p key={p.slice(0, 32)}>{p}</p>
              ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
