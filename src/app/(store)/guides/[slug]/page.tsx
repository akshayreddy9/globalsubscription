import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ProductGrid } from "@/components/product-card";
import { Breadcrumbs, JsonLd } from "@/components/ui";
import { getProductsBySlugs } from "@/lib/catalog";
import { getSettings } from "@/lib/data";
import { getGuide, guides, type GuideSection } from "@/lib/guides";
import { articleLd, breadcrumbLd, openGraphBase, paths } from "@/lib/seo";

/** Every guide, drafts too: the build needs at least one, and a draft's page is a 404 (see `resolve`). */
export function generateStaticParams() {
  return guides.map((g) => ({ slug: g.slug }));
}

async function resolve(params: PageProps<"/guides/[slug]">["params"]) {
  const guide = getGuide((await params).slug);
  if (!guide) notFound();
  return guide;
}

export async function generateMetadata({ params }: PageProps<"/guides/[slug]">): Promise<Metadata> {
  const [guide, settings] = await Promise.all([resolve(params), getSettings()]);
  return {
    title: guide.seoTitle,
    description: guide.description,
    alternates: { canonical: paths.guide(guide.slug) },
    openGraph: {
      ...openGraphBase(settings),
      type: "article",
      publishedTime: guide.published,
      modifiedTime: guide.updated,
      title: guide.seoTitle,
      description: guide.description,
      url: paths.guide(guide.slug),
      images: "/opengraph-image.png",
    },
    robots: guide.approved ? undefined : { index: false, follow: true },
  };
}

const day = (iso: string) => new Intl.DateTimeFormat("en-GB", { dateStyle: "long", timeZone: "UTC" }).format(new Date(`${iso}T00:00:00Z`));

export default async function GuidePage({ params }: PageProps<"/guides/[slug]">) {
  const [guide, settings] = await Promise.all([resolve(params), getSettings()]);
  const products = await getProductsBySlugs(guide.products);
  const crumbs = [
    { name: "Home", path: "/" },
    { name: "Guides", path: paths.guides() },
    { name: guide.title, path: paths.guide(guide.slug) },
  ];
  return (
    <div className="container-x pt-10">
      <JsonLd data={breadcrumbLd(crumbs)} />
      <JsonLd data={articleLd(guide, settings)} />
      <article className="max-w-3xl">
        <Breadcrumbs items={crumbs.map((c, i) => ({ name: c.name, href: i < crumbs.length - 1 ? c.path : undefined }))} />
        <h1 className="mt-6 text-3xl font-extrabold sm:text-4xl">{guide.title}</h1>
        <p className="mt-3 text-sm text-fg-3">
          By {settings.name} · Updated {day(guide.updated)}
        </p>
        {!guide.approved && <p className="mt-6 rounded-xl border border-coral/40 bg-coral/10 px-4 py-3 text-sm text-fg">Draft — only visible on this computer until it is approved.</p>}
        <p className="mt-6 text-lg leading-relaxed text-fg-2">{guide.intro}</p>
        <div className="mt-10 space-y-10">
          {guide.sections.map((s) => (
            <Section key={s.heading} section={s} />
          ))}
          <section>
            <h2 className="mb-3 text-xl font-extrabold">Official sources</h2>
            <ul className="space-y-2 text-sm">
              {guide.sources.map((s) => (
                <li key={s.url}>
                  <a href={s.url} target="_blank" rel="noopener noreferrer" className="text-fg-2 underline underline-offset-2 hover:text-lime">
                    {s.label}
                  </a>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </article>
      {products.length > 0 && (
        <section aria-labelledby="guide-products" className="mt-20">
          <h2 id="guide-products" className="mb-6 text-2xl font-extrabold">
            Subscriptions in this guide
          </h2>
          <ProductGrid products={products} />
        </section>
      )}
    </div>
  );
}

function Section({ section: s }: { section: GuideSection }) {
  return (
    <section>
      <h2 className="mb-3 text-xl font-extrabold">{s.heading}</h2>
      {s.body && (
        <div className="prose-store">
          {s.body.map((p) => (
            <p key={p.slice(0, 32)}>{p}</p>
          ))}
        </div>
      )}
      {s.steps && (
        <ol className="space-y-3">
          {s.steps.map((step, i) => (
            <li key={step} className="flex gap-3 leading-relaxed text-fg-2">
              <span aria-hidden className="font-mono text-sm leading-7 font-semibold text-lime">
                {i + 1}
              </span>
              {step}
            </li>
          ))}
        </ol>
      )}
      {s.points && (
        <ul className="space-y-2.5">
          {s.points.map((point) => (
            <li key={point} className="flex gap-3 leading-relaxed text-fg-2">
              <span aria-hidden className="mt-2.5 size-1.5 shrink-0 rounded-full bg-fg-3" />
              {point}
            </li>
          ))}
        </ul>
      )}
      {s.table && (
        <div className="overflow-x-auto rounded-[var(--radius-card)] border border-edge">
          <table className="w-full text-left text-sm">
            <thead className="bg-panel-2 text-xs tracking-wide text-fg-3 uppercase">
              <tr>
                {s.table[0].map((cell, i) =>
                  i === 0 ? (
                    <td key="corner" className="px-3 py-3 sm:px-4" />
                  ) : (
                    <th key={cell} scope="col" className="px-3 py-3 font-semibold sm:px-4">
                      {cell}
                    </th>
                  ),
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-edge bg-panel">
              {s.table.slice(1).map(([name, ...cells]) => (
                <tr key={name}>
                  <th scope="row" className="px-3 py-3 font-semibold text-fg sm:px-4">
                    {name}
                  </th>
                  {cells.map((cell, i) => (
                    <td key={i} className="px-3 py-3 text-fg-2 sm:px-4">
                      {cell}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
