import type { Metadata } from "next";
import Link from "next/link";
import { Marquee } from "@/components/marquee";
import { ProductGrid, TopPicks } from "@/components/product-card";
import { RatingSummary, ReviewList, Stars } from "@/components/reviews";
import { CountryChecker, DealPrice, Price, SupportStatus } from "@/components/prefs";
import { Slider } from "@/components/slider";
import { SafetySection } from "@/components/safety";
import { SearchForm } from "@/components/site-chrome";
import { FaqList, Icon, JsonLd, ProductArt, SectionHeading, type IconName } from "@/components/ui";
import { CURRENCIES } from "@/config/currencies";
import { bestSaving, cheapestPlan, filterAndSort, isInStock, listCategories, listProducts, officialPriceCents, savingPercent, type Product } from "@/lib/catalog";
import { channelHref, channelLabels, enabledChannels } from "@/lib/contact";
import { getContent, getRatingsBySlug, getRecentOrderCounts, getSettings, listApprovedReviews, summarise } from "@/lib/data";
import { faqLd, organizationLd, paths, websiteLd } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const s = await getSettings();
  return {
    title: { absolute: `${s.home.seoTitle || "Premium Subscriptions Worldwide"} | ${s.name}` },
    description: s.home.seoDescription || s.tagline,
    alternates: { canonical: "/" },
  };
}

export default async function HomePage() {
  const [all, categories, settings, content, reviews, orderCounts, ratings] = await Promise.all([
    listProducts(),
    listCategories(),
    getSettings(),
    getContent(),
    listApprovedReviews(),
    getRecentOrderCounts(),
    getRatingsBySlug(),
  ]);
  const { home } = settings;
  const sorted = filterAndSort(all);
  const heroes = sorted.filter((p) => p.heroRank && isInStock(p)).slice(0, 3);
  const picked = sorted.filter((p) => p.featured || p.heroRank);
  // Fill the grid to full rows of four with other in-stock products.
  const featured = [...picked, ...sorted.filter((p) => !p.featured && !p.heroRank && isInStock(p))].slice(0, Math.max(4, Math.ceil(Math.min(picked.length, 8) / 4) * 4));
  // "Popular now" slider: the picks first, then every other in-stock product.
  const pool = [...featured, ...sorted.filter((p) => !featured.includes(p))].filter(isInStock);
  // Full pages of four only (at most three pages), so no page of the slider is half empty.
  const heroCards = pool.slice(0, Math.min(12, Math.max(4, pool.length - (pool.length % 4))));
  const bestsellers = rankBestsellers(all, orderCounts);
  const reviewSummary = summarise(reviews);
  const titles = Object.fromEntries(all.map((p) => [p.slug, p.title]));
  const topSaving = Math.max(0, ...all.map((p) => bestSaving(p) ?? 0));
  const brands = [...new Set(all.map((p) => p.brand))];

  return (
    <>
      <JsonLd data={organizationLd(settings)} />
      <JsonLd data={websiteLd(settings)} />
      <JsonLd data={faqLd(content.homeFaqs)} />

      {/* Hero */}
      <section className="relative isolate overflow-hidden">
        <div aria-hidden className="absolute -top-48 -left-32 -z-10 size-[38rem] rounded-full bg-lime/15 blur-[120px]" />
        <div aria-hidden className="absolute top-20 -right-40 -z-10 size-[34rem] rounded-full bg-[#7c5cff]/20 blur-[120px]" />
        <div aria-hidden className="absolute inset-0 -z-10 [background-image:linear-gradient(var(--color-edge)_1px,transparent_1px),linear-gradient(90deg,var(--color-edge)_1px,transparent_1px)] [background-size:56px_56px] opacity-30 [mask-image:radial-gradient(ellipse_at_top,black,transparent_70%)]" />
        <div className="container-x grid grid-cols-[minmax(0,1fr)] items-center gap-14 pt-14 pb-20 lg:grid-cols-[1.1fr_1fr] lg:pt-20 lg:pb-28">
          <div className="min-w-0">
            <p className="chip mb-7 border-lime/30 bg-lime/10 text-lime">
              <Icon name="globe" className="size-3.5" /> {home.heroEyebrow}
            </p>
            <h1 className="text-[clamp(1.85rem,9.4vw,2.6rem)] leading-[1.02] font-bold [overflow-wrap:anywhere] sm:text-6xl lg:text-[4.25rem]">
              <HeroTitle text={home.heroTitle} />
              {home.heroHighlight && (
                <>
                  <br />
                  <span className="bg-gradient-to-r from-lime via-[#e6ff9a] to-sky bg-clip-text text-transparent">{home.heroHighlight}</span>
                </>
              )}
            </h1>
            <p className="mt-7 max-w-xl text-lg leading-relaxed text-fg-2">
              {home.heroSubtitle}
            </p>
            <div className="mt-9 max-w-xl">
              <SearchForm size="lg" />
            </div>
            <p className="mt-4 text-sm text-fg-3">
              Popular:{" "}
              {heroCards.slice(0, 3).map((p, i) => (
                <span key={p.id}>
                  {i > 0 && ", "}
                  <Link href={paths.product(p.slug)} className="text-fg-2 underline-offset-4 hover:text-lime hover:underline">
                    {p.title}
                  </Link>
                </span>
              ))}
            </p>
          </div>
          <HeroPicks products={heroCards} />
        </div>
      </section>

      {/* Trust bar — only claims the business actually guarantees */}
      <section aria-label="Why customers trust us" className="border-y border-edge bg-panel/50">
        <ul className="container-x grid gap-x-6 gap-y-4 py-6 text-sm sm:grid-cols-3">
          {(
            [
              ["key", "On your own account", "We sign in and set it up for you"],
              ["refresh", "Full-term warranty", "Fixed, replaced or refunded per day"],
              ["bolt", "Ready within 6 hours", "During team hours, in your time zone"],
            ] as [IconName, string, string][]
          ).map(([icon, title, body]) => (
            <li key={title} className="flex items-start gap-3">
              <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-lime/10 text-lime">
                <Icon name={icon} className="size-4" />
              </span>
              <span>
                <span className="block font-semibold text-fg">{title}</span>
                <span className="block text-xs text-fg-3">{body}</span>
              </span>
            </li>
          ))}
        </ul>
      </section>

      {/* Brand marquee */}
      <section aria-label="Services we offer" className="border-b border-edge py-5">
        <Marquee items={brands} />
      </section>

      {/* Hero products — the owner's top picks, set in the admin ("Hero product position") */}
      {heroes.length > 0 && (
        <section aria-labelledby="top-picks" className="container-x pt-16">
          <SectionHeading id="top-picks" eyebrow="Top picks" title="Our most popular subscriptions" />
          <TopPicks products={heroes} />
        </section>
      )}

      {/* Stats — derived from the catalog and settings, not marketing claims */}
      <section aria-label="At a glance" className="container-x pt-16">
        <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-[var(--radius-card)] border border-edge bg-edge lg:grid-cols-4">
          {[
            { k: "Premium services", v: String(all.length) },
            { k: "Save up to", v: topSaving ? `${topSaving}%` : "—", note: "vs official US price" },
            { k: "Typical delivery", v: `${settings.replyMinutes} min`, note: "during team hours" },
            { k: "Currencies shown", v: String(CURRENCIES.length) },
          ].map((s) => (
            <div key={s.k} className="bg-panel p-6">
              <dt className="text-sm text-fg-3">{s.k}</dt>
              <dd className="mt-2 font-display text-3xl font-bold text-fg">{s.v}</dd>
              {s.note && <dd className="mt-1 text-xs text-fg-3">{s.note}</dd>}
            </div>
          ))}
        </dl>
      </section>

      {/* Categories */}
      <section aria-labelledby="cats" className="container-x pt-24">
        <SectionHeading id="cats" eyebrow="Browse" title="Shop by category" />
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {categories.map((c) => {
            const items = all.filter((p) => p.category === c.slug);
            return (
              <li key={c.slug}>
                <Link href={paths.category(c.slug)} className="group relative flex h-full min-h-48 flex-col justify-between overflow-hidden rounded-[var(--radius-card)] border border-edge bg-panel p-5 transition hover:border-edge-2">
                  <div aria-hidden className="absolute -top-16 -right-16 size-40 rounded-full opacity-25 blur-2xl transition group-hover:opacity-45" style={{ background: c.hue }} />
                  <span className="font-mono text-xs font-semibold" style={{ color: c.hue }}>
                    {String(items.length).padStart(2, "0")} services
                  </span>
                  <div>
                    <h3 className="text-lg font-semibold">{c.name}</h3>
                    <p className="mt-1 text-sm text-fg-2">{c.blurb}</p>
                    <p className="mt-4 truncate text-xs text-fg-3">{[...new Set(items.map((p) => p.brand))].join(" · ")}</p>
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      </section>

      {/* Featured */}
      <section aria-labelledby="featured" className="container-x pt-24">
        <SectionHeading
          id="featured"
          eyebrow="Featured"
          title="Most-wanted subscriptions"
          action={
            <Link href={paths.shop()} className="btn btn-ghost">
              View all <Icon name="arrow" className="size-4" />
            </Link>
          }
        />
        <ProductGrid products={featured} />
      </section>

      {/* Bestsellers — ranked from real paid orders, hidden until there are enough to mean something */}
      {bestsellers.length > 0 && (
        <section aria-labelledby="best" className="container-x pt-24">
          <SectionHeading id="best" eyebrow="Bestsellers" title="Most ordered this month" intro="Ranked by paid orders in the last 30 days." />
          <ol className={`grid gap-3 md:grid-cols-2 ${["", "", "", "lg:grid-cols-3", "lg:grid-cols-4", "lg:grid-cols-5"][bestsellers.length]}`}>
            {bestsellers.map(({ product, count }, i) => {
              const plan = cheapestPlan(product);
              const r = ratings[product.slug];
              return (
                <li key={product.id}>
                  <Link href={paths.product(product.slug)} className={`group flex h-full items-center gap-4 rounded-[var(--radius-card)] border border-edge bg-panel p-4 transition hover:-translate-y-0.5 hover:border-edge-2 ${bestsellers.length >= 4 ? "lg:flex-col lg:items-start" : ""}`}>
                    <span className={`font-display text-3xl font-bold tabular-nums ${i === 0 ? "text-lime" : "text-fg-3"}`}>{i + 1}</span>
                    <span className="grid min-w-0 flex-1 gap-1">
                      <span className="truncate font-semibold group-hover:text-lime">{product.title}</span>
                      <span className="text-xs text-fg-3">{count} orders · 30 days</span>
                      {r && r.count > 0 && (
                        <span className="flex items-center gap-1 text-xs text-fg-2">
                          <Stars rating={r.average} className="size-3" /> {r.average.toFixed(1)}
                        </span>
                      )}
                    </span>
                    <span className={`text-right text-xs text-fg-3 ${bestsellers.length >= 4 ? "lg:text-left" : ""}`}>
                      from <Price cents={plan.priceCents} className="block font-mono text-base font-semibold text-fg" />
                    </span>
                  </Link>
                </li>
              );
            })}
          </ol>
        </section>
      )}

      {/* How it works */}
      <section aria-labelledby="how" className="container-x pt-28">
        <SectionHeading id="how" eyebrow="How it works" title="We set it up for you, in four steps" />
        <ol className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {(
            [
              ["search", "Pick a plan", "Choose the service and duration. You see the official price and your discount before you decide."],
              ["chat", "Order and pay", "Enter your account's email and password (plus a backup code if it uses 2-step verification) — or ask for a brand-new ready account — and pay."],
              ["lock", "Kept encrypted", "Your sign-in is encrypted, seen only by our team, and deleted once your order is done. Change your password afterwards."],
              ["bolt", "Ready to use", "We activate the plan and hand the account back, ready to use — within 6 hours during team hours."],
            ] as [IconName, string, string][]
          ).map(([icon, title, body], i) => (
            <li key={title} className="card relative p-6">
              <span className="absolute top-6 right-6 font-mono text-xs text-fg-3">0{i + 1}</span>
              <span className="grid size-11 place-items-center rounded-xl bg-lime/10 text-lime">
                <Icon name={icon} />
              </span>
              <h3 className="mt-5 text-lg font-semibold">{title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-fg-2">{body}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* Worldwide */}
      <section aria-labelledby="world" className="container-x pt-28">
        <div className="grid items-center gap-10 lg:grid-cols-[1fr_1.1fr]">
          <div>
            <p className="eyebrow mb-3">Built for every country</p>
            <h2 id="world" className="text-3xl font-semibold sm:text-4xl">
              One store for the whole world.
            </h2>
            <p className="mt-5 max-w-lg text-lg leading-relaxed text-fg-2">Prices in your currency, team hours in your time zone, and a clear answer on whether each service works where you live — before you pay a cent.</p>
            <ul className="mt-8 space-y-4">
              {[
                ["globe", "Availability checked for your country on every product"],
                ["clock", "Delivery hours shown in your local time"],
                ["sparkle", `Prices shown in ${CURRENCIES.length} currencies, charged in USD`],
              ].map(([icon, text]) => (
                <li key={text} className="flex items-center gap-3">
                  <span className="grid size-9 place-items-center rounded-full bg-panel-2 text-lime">
                    <Icon name={icon as IconName} className="size-4" />
                  </span>
                  {text}
                </li>
              ))}
            </ul>
            <div className="card mt-8 inline-block px-5 py-4">
              <SupportStatus variant="card" />
            </div>
          </div>
          <CountryChecker products={all.map((p) => ({ slug: p.slug, title: p.title, availability: p.availability }))} />
        </div>
      </section>

      {/* Comparison */}
      <section aria-labelledby="compare" className="container-x pt-28">
        <SectionHeading id="compare" eyebrow="Why us" title="Cheap shouldn't mean sketchy" intro="How we compare with the typical discount-subscription site." />
        <div className="overflow-hidden rounded-[var(--radius-card)] border border-edge">
          <table className="w-full text-left text-sm">
            <thead className="bg-panel-2 text-xs tracking-wide text-fg-3 uppercase">
              <tr className="max-sm:grid max-sm:grid-cols-2">
                <th scope="col" className="px-5 py-4 font-semibold max-sm:hidden"></th>
                <th scope="col" className="px-5 py-4 font-semibold text-lime max-sm:px-4">{settings.name}</th>
                <th scope="col" className="px-5 py-4 font-semibold max-sm:px-4">Typical reseller</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-edge bg-panel">
              {[
                ["Account", "Your own account, or a new one just for you", "Shared logins or “private profiles”"],
                ["Your sign-in", "Encrypted, deleted after delivery", "Sent in plain chat and kept forever"],
                ["Plan pricing", "Every duration priced separately", "Same price for 3, 6 or 12 months"],
                ["Discounts", "Measured against the official price", "Inflated “was” prices"],
                ["Stock & urgency", "Real stock status only", "“Only 3 left!” counters"],
                ["Currency & hours", "Your currency, your time zone", "USD only, one time zone"],
                ["Refunds", "Written policy, full-term warranty", "Contradicting or missing"],
              ].map(([k, us, them]) => (
                <tr key={k} className="max-sm:grid max-sm:grid-cols-2">
                  <th scope="row" className="px-5 py-4 font-semibold text-fg-2 max-sm:col-span-2 max-sm:px-4 max-sm:pb-0 max-sm:text-xs max-sm:tracking-wide max-sm:uppercase">
                    {k}
                  </th>
                  <td className="px-5 py-4 max-sm:px-4 max-sm:pt-2">
                    <span className="inline-flex items-center gap-2 text-fg">
                      <Icon name="check" className="size-4 shrink-0 text-good" />
                      {us}
                    </span>
                  </td>
                  <td className="px-5 py-4 text-fg-3 max-sm:px-4 max-sm:pt-2">
                    <span className="inline-flex items-center gap-2">
                      <Icon name="x" className="size-4 shrink-0 text-bad" />
                      {them}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Is this safe? */}
      <div className="container-x pt-28">
        <SafetySection points={content.safetyPoints} />
      </div>

      {/* Reviews — real, verified, and only once there are a few */}
      {reviews.length >= 3 && (
        <section aria-labelledby="said" className="container-x pt-28">
          <SectionHeading
            id="said"
            eyebrow="Verified reviews"
            title="What customers say"
            intro={<RatingSummary summary={reviewSummary} />}
            action={
              <Link href={paths.reviews()} className="btn btn-ghost">
                All reviews <Icon name="arrow" className="size-4" />
              </Link>
            }
          />
          <div className="grid gap-4 lg:grid-cols-3 [&>ul]:contents">
            <ReviewList reviews={reviews.slice(0, 3)} productTitles={titles} />
          </div>
        </section>
      )}

      {/* FAQ */}
      <section aria-labelledby="faq" className="container-x grid gap-10 pt-28 lg:grid-cols-[1fr_1.6fr]">
        <div>
          <p className="eyebrow mb-3">FAQ</p>
          <h2 id="faq" className="text-3xl font-semibold">
            Questions, answered
          </h2>
          <p className="mt-4 text-fg-2">
            Still unsure?{" "}
            <Link href={paths.help()} className="font-semibold text-lime hover:underline">
              Visit the help centre
            </Link>{" "}
            or message us.
          </p>
        </div>
        <FaqList faqs={content.homeFaqs} />
      </section>

      {/* Contact CTA */}
      <section className="container-x pt-28">
        <div className="relative isolate overflow-hidden rounded-[28px] bg-lime px-6 py-12 text-lime-ink sm:px-12">
          <div aria-hidden className="absolute -right-20 -bottom-24 -z-10 size-80 rounded-full bg-white/40 blur-3xl" />
          <div className="grid items-center gap-8 lg:grid-cols-[1.4fr_1fr]">
            <div>
              <h2 className="text-3xl font-bold sm:text-4xl">Not sure which plan fits?</h2>
              <p className="mt-3 max-w-lg text-lg text-lime-ink/75">Message our team — we&apos;ll tell you honestly whether a service works for your account and country.</p>
            </div>
            <div className="flex flex-wrap gap-3 lg:justify-end">
              {enabledChannels(settings).map((c) => (
                <a key={c} href={channelHref(settings, c)} className="btn h-12 bg-lime-ink px-6 text-lime hover:bg-black" {...(c === "email" ? {} : { target: "_blank", rel: "noopener noreferrer" })}>
                  <Icon name={c === "email" ? "mail" : "chat"} className="size-4" />
                  {channelLabels[c]}
                </a>
              ))}
            </div>
          </div>
        </div>
      </section>
    </>
  );
}

/** Splits the admin-set headline at sentence breaks so each phrase gets its own line. */
function HeroTitle({ text }: { text: string }) {
  const parts = text.split(/(?<=[.!?])\s+/).filter(Boolean);
  return parts.map((p, i) => (
    <span key={i}>
      {i > 0 && <br />}
      {p}
    </span>
  ));
}

/**
 * "Popular now" tiles. Each tile's label and price describe the same plan (the cheapest
 * in-stock one), and only in-stock products are shown.
 */
function HeroPicks({ products }: { products: Product[] }) {
  return (
    <div className="relative min-w-0">
      <div aria-hidden className="absolute -inset-6 -z-10 rounded-[40px] bg-gradient-to-br from-lime/10 via-transparent to-[#7c5cff]/15 blur-2xl" />
      <div className="flex items-center justify-between pb-3">
        <p className="eyebrow">Popular now</p>
        <Link href={paths.shop()} className="text-xs font-semibold text-fg-2 hover:text-lime">
          See all →
        </Link>
      </div>
      {/* Pages of four (2 × 2); swipe or use the arrows for the next four. */}
      <Slider label="Popular subscriptions" count={Math.ceil(products.length / 4)}>
        {Array.from({ length: Math.ceil(products.length / 4) }, (_, page) => (
          <li key={page} className="shrink-0 basis-full snap-start">
            <ul className="grid grid-cols-2 gap-3">
              {products.slice(page * 4, page * 4 + 4).map((p) => {
                const plan = cheapestPlan(p);
                return (
                  <li key={p.id}>
                    <Link
                      href={paths.product(p.slug)}
                      className="group block h-full rounded-[22px] border border-white/10 bg-panel/90 p-2 shadow-2xl shadow-black/50 backdrop-blur transition duration-200 hover:border-lime/50"
                    >
                      <ProductArt product={p} label={plan.label} />
                      <div className="px-2 pt-3 pb-1.5">
                        <span className="line-clamp-2 min-h-10 text-sm leading-tight font-semibold group-hover:text-lime">{p.title}</span>
                        <DealPrice cents={plan.priceCents} officialCents={officialPriceCents(p, plan)} pct={savingPercent(p, plan)} size="md" className="mt-1.5" />
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </li>
        ))}
      </Slider>
    </div>
  );
}

/** Top five products by paid orders in 30 days; empty until there are at least 10 such orders. */
function rankBestsellers(products: Product[], counts: Record<string, number>): { product: Product; count: number }[] {
  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  if (total < 10) return [];
  return products
    .map((product) => ({ product, count: counts[product.slug] ?? 0 }))
    .filter((x) => x.count >= 3)
    .sort((a, b) => b.count - a.count)
    .slice(0, 5);
}
