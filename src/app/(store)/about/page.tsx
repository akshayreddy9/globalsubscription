import type { Metadata } from "next";
import Link from "next/link";
import { Icon, PageHeader } from "@/components/ui";
import { channelHandle, channelHref, channelLabels, enabledChannels } from "@/lib/contact";
import { getSettings } from "@/lib/data";
import { paths } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const s = await getSettings();
  return {
    title: "About us",
    description: `Who runs ${s.name}, how we source and deliver subscriptions, and how to reach us.`,
    alternates: { canonical: paths.about() },
  };
}

/** Business identity page — buyers in this market check who is behind a store before paying. */
export default async function AboutPage() {
  const s = await getSettings();
  const paragraphs = s.about.split(/\n\s*\n/).filter(Boolean);
  const facts = [
    ["Business", s.legalEntity || s.name],
    ["Registration", s.registration],
    ["Address", s.address],
    ["Support hours", `${s.supportHours.open}–${s.supportHours.close} (${s.supportHours.timeZone})`],
  ].filter(([, v]) => v) as [string, string][];

  return (
    <>
      <PageHeader eyebrow="About us" title={`Who's behind ${s.name}`} intro={s.tagline} />
      <div className="container-x grid gap-10 pt-12 lg:grid-cols-[1.5fr_1fr]">
        <div className="prose-store max-w-2xl text-lg">
          {paragraphs.map((p) => (
            <p key={p.slice(0, 40)}>{p}</p>
          ))}
          <p>
            <Link href={`${paths.help()}#safe`} className="font-semibold text-lime hover:underline">
              How every order works →
            </Link>
          </p>
        </div>
        <aside className="space-y-4">
          <dl className="card divide-y divide-edge">
            {facts.map(([k, v]) => (
              <div key={k} className="p-5">
                <dt className="text-xs font-bold tracking-[0.14em] text-fg-3 uppercase">{k}</dt>
                <dd className="mt-1 text-fg">{v}</dd>
              </div>
            ))}
          </dl>
          <div className="card p-5">
            <h2 className="font-extrabold">Reach us</h2>
            <ul className="mt-3 space-y-2">
              {enabledChannels(s).map((c) => (
                <li key={c}>
                  <a href={channelHref(s, c)} className="flex items-center gap-3 rounded-xl border border-edge px-4 py-3 hover:border-lime" {...(c === "email" ? {} : { target: "_blank", rel: "noopener noreferrer" })}>
                    <Icon name={c === "email" ? "mail" : "chat"} className="size-5 text-lime" />
                    <span className="text-sm">
                      <span className="block font-semibold">{channelLabels[c]}</span>
                      <span className="text-fg-3">{channelHandle(s, c)}</span>
                    </span>
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </aside>
      </div>
    </>
  );
}
