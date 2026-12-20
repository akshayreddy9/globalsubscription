import type { Metadata } from "next";
import Link from "next/link";
import { SafetySection } from "@/components/safety";
import { FaqList, Icon, JsonLd, PageHeader } from "@/components/ui";
import { listCategories } from "@/lib/catalog";
import { getContent, listPolicies } from "@/lib/data";
import { faqLd, paths } from "@/lib/seo";

export const metadata: Metadata = {
  title: "Help Centre & FAQ",
  description: "Answers about delivery, activation, country availability, currencies, warranty and refunds.",
  alternates: { canonical: paths.help() },
};

export default async function HelpPage() {
  const [categories, { homeFaqs, safetyPoints }, policies] = await Promise.all([listCategories(), getContent(), listPolicies()]);
  return (
    <>
      <JsonLd data={faqLd([...homeFaqs, ...categories.flatMap((c) => c.faqs)])} />
      <PageHeader eyebrow="Help centre" title="How can we help?" intro="Everything about ordering, activation, availability in your country, and refunds." />
      <div className="container-x scroll-mt-32 pt-12" id="safe">
        <SafetySection id="safe-heading" withLink={false} points={safetyPoints} />
      </div>
      <div className="container-x grid gap-12 pt-16 lg:grid-cols-[1.6fr_1fr]">
        <div className="space-y-14">
          <section aria-labelledby="general">
            <h2 id="general" className="mb-5 text-2xl font-extrabold">
              Ordering & delivery
            </h2>
            <FaqList faqs={homeFaqs} />
          </section>
          {categories
            .filter((c) => c.faqs.length > 0)
            .map((c) => (
              <section key={c.slug} aria-labelledby={`faq-${c.slug}`}>
                <h2 id={`faq-${c.slug}`} className="mb-5 text-2xl font-extrabold">
                  <Link href={paths.category(c.slug)} className="hover:text-lime">
                    {c.name}
                  </Link>
                </h2>
                <FaqList faqs={c.faqs} />
              </section>
            ))}
        </div>
        <aside className="space-y-4 lg:sticky lg:top-32 lg:self-start">
          {[
            ["Track an order", "Check where your order is.", paths.track(), "box"],
            ["Contact support", "Message a real person.", paths.contact(), "chat"],
          ].map(([title, body, href, icon]) => (
            <Link key={href} href={href} className="card flex items-center gap-4 p-5 hover:border-lime">
              <span className="grid size-11 place-items-center rounded-xl bg-lime/10 text-lime">
                <Icon name={icon as "box"} />
              </span>
              <span>
                <span className="block font-semibold">{title}</span>
                <span className="text-sm text-fg-2">{body}</span>
              </span>
            </Link>
          ))}
          <div className="card p-5">
            <h2 className="font-extrabold">Policies</h2>
            <ul className="mt-3 space-y-3 text-sm">
              {policies.map((p) => (
                <li key={p.slug}>
                  <Link href={paths.policy(p.slug)} className="font-semibold text-lime hover:underline">
                    {p.title}
                  </Link>
                  <span className="block text-fg-3">{p.summary}</span>
                </li>
              ))}
            </ul>
          </div>
        </aside>
      </div>
    </>
  );
}
