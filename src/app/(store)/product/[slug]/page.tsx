import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { GuideLinks } from "@/components/guides";
import { PlanPicker } from "@/components/plan-picker";
import { AvailabilityList, Price } from "@/components/prefs";
import { ProductGrid } from "@/components/product-card";
import { Breadcrumbs, BulkNote, FaqList, GuaranteeBadges, Icon, JsonLd, ProductArt, type IconName } from "@/components/ui";
import { SETUP_FAQS } from "@/lib/catalog/account-setup";
import { deliveryLabels, getCategory, getProduct, getProductsBySlugs, listProducts, perMonthCents, savingPercent, type Product } from "@/lib/catalog";
import { RatingSummary, ReviewList } from "@/components/reviews";
import { getRecentOrderCounts, getSettings, listApprovedReviews, summarise } from "@/lib/data";
import { guidesForProduct } from "@/lib/guides";
import { breadcrumbLd, faqLd, openGraphBase, paths, productDescription, productLd, productTitle } from "@/lib/seo";

export async function generateStaticParams() {
  return (await listProducts()).map((p) => ({ slug: p.slug }));
}

async function resolve(params: PageProps<"/product/[slug]">["params"]) {
  const product = await getProduct((await params).slug);
  if (!product) notFound();
  const category = (await getCategory(product.category))!;
  return { product, category };
}

export async function generateMetadata({ params }: PageProps<"/product/[slug]">): Promise<Metadata> {
  const [{ product }, settings] = await Promise.all([resolve(params), getSettings()]);
  const title = productTitle(product, settings);
  const description = productDescription(product);
  return {
    title,
    description,
    alternates: { canonical: paths.product(product.slug) },
    openGraph: { ...openGraphBase(settings), title, description, url: paths.product(product.slug) },
  };
}

export default async function ProductPage({ params }: PageProps<"/product/[slug]">) {
  const [{ product, category }, settings] = await Promise.all([resolve(params), getSettings()]);
  const [related, allReviews, orderCounts] = await Promise.all([getProductsBySlugs(product.related), listApprovedReviews(), getRecentOrderCounts()]);
  const reviews = allReviews.filter((r) => r.productSlug === product.slug);
  const summary = summarise(reviews);
  // Shown only once it's a meaningful, real number.
  const recentOrders = orderCounts[product.slug] ?? 0;
  const delivery = deliveryLabels[product.delivery.method];
  const guides = guidesForProduct(product.slug);
  const crumbs = [
    { name: "Home", path: "/" },
    { name: category.name, path: paths.category(category.slug) },
    { name: product.title, path: paths.product(product.slug) },
  ];

  return (
    <div className="container-x pt-8">
      <JsonLd data={breadcrumbLd(crumbs)} />
      <JsonLd data={productLd(product, category, settings, reviews)} />
      <JsonLd data={faqLd([...product.faqs, ...SETUP_FAQS, ...category.faqs])} />
      <Breadcrumbs items={crumbs.map((c, i) => ({ name: c.name, href: i < crumbs.length - 1 ? c.path : undefined }))} />

      <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_460px] lg:gap-x-12 lg:gap-y-14">
        <div className="lg:col-start-1">
          <div className="mx-auto max-w-md max-lg:hidden lg:mx-0 lg:max-w-none">
            <div className="relative">
              <div aria-hidden className="absolute inset-6 -z-10 rounded-full opacity-40 blur-3xl" style={{ background: product.art.from }} />
              <div className="[&>div]:aspect-[16/10] [&>div]:rounded-[28px] [&>div]:text-3xl xl:[&>div]:text-4xl">
                <ProductArt product={product} size="hero" label={category.name} />
              </div>
            </div>
          </div>
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:mt-5 lg:grid-cols-2">
            {(
              [
                ["key", "Account", "Yours or a new one"],
                ["bolt", "Ready in", "Within 6 hours"],
                ["refresh", "Warranty", "Full term"],
                ["lock", "Your sign-in", "Encrypted, then deleted"],
              ] as [IconName, string, string][]
            ).map(([icon, k, v]) => (
              <li key={k} className="card flex items-center gap-3 p-3.5">
                <Icon name={icon} className="size-5 shrink-0 text-lime" />
                <div>
                  <p className="text-xs text-fg-3">{k}</p>
                  <p className="text-sm font-semibold">{v}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>

        {/* On phones the plan picker comes first, so price and plans are visible without scrolling.
            It only sticks on screens tall enough to show all of it; the buy bar covers the rest. */}
        <aside aria-label="Choose a plan" className="max-lg:order-first lg:top-32 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:self-start lg:[@media(min-height:68rem)]:sticky">
          <div className="card p-6 sm:p-7">
            <div className="mb-5 lg:hidden">
              <ProductArt product={product} size="banner" label={category.name} />
            </div>
            <p className="eyebrow">{product.brand}</p>
            <h1 className="mt-2 text-3xl font-extrabold">{product.title}</h1>
            {(summary.count > 0 || recentOrders >= 3) && (
              <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1">
                <RatingSummary summary={summary} href="#reviews" />
                {recentOrders >= 3 && (
                  <span className="inline-flex items-center gap-1 text-sm text-fg-2">
                    <Icon name="bolt" className="size-4 text-lime" /> Ordered {recentOrders} times in the last 30 days
                  </span>
                )}
              </div>
            )}
            <p className="mt-3 leading-relaxed text-fg-2">{product.tagline}</p>
            <div className="mt-6">
              <PlanPicker product={product} />
            </div>
            <GuaranteeBadges className="mt-6" />
            <BulkNote className="mt-2.5" />
          </div>
          <p className="mt-4 flex items-start gap-2 px-1 text-xs leading-relaxed text-fg-3">
            <Icon name="shield" className="size-4 shrink-0" />
            <span>
              {settings.name} is an independent reseller and isn&apos;t affiliated with {product.brand}.{" "}
              <Link href={`${paths.help()}#safe`} className="font-semibold text-fg-2 underline underline-offset-2 hover:text-lime">
                Is this safe?
              </Link>
            </span>
          </p>
        </aside>

        <div className="min-w-0 space-y-12 lg:col-start-1">
          <Section title="Overview">
            <div className="prose-store">
              {product.description.map((p) => (
                <p key={p.slice(0, 32)}>{p}</p>
              ))}
            </div>
          </Section>

          {product.plans.length > 1 && (
            <Section title="Compare plans">
              <PlanTable product={product} />
            </Section>
          )}

          <Section title="How you'll receive it">
            <div className="card p-5">
              <p className="font-semibold">{delivery.short}</p>
              <p className="mt-1 text-sm leading-relaxed text-fg-2">{delivery.long}</p>
              <p className="mt-4 flex items-start gap-2 text-sm">
                <Icon name="clock" className="mt-0.5 size-4 shrink-0 text-lime" />
                {product.delivery.time}
              </p>
            </div>
            <ol className="mt-6 grid gap-3 sm:grid-cols-3">
              {product.steps.map((step, i) => (
                <li key={step} className="card p-5">
                  <span className="font-mono text-xs font-semibold text-lime">STEP {i + 1}</span>
                  <p className="mt-2 text-sm leading-relaxed text-fg-2">{step}</p>
                </li>
              ))}
            </ol>
          </Section>

          <Section title="Where it works">
            <AvailabilityList availability={product.availability} />
          </Section>

          <div className="grid gap-12 md:grid-cols-2">
            <Section title="What you need">
              <List items={product.requirements} />
            </Section>
            <Section title="Good to know">
              <List items={product.goodToKnow} muted />
            </Section>
          </div>

          <Section title="Warranty & refunds">
            <p className="leading-relaxed text-fg-2">{product.warranty}</p>
            <Link href={paths.policy("refunds")} className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-lime hover:underline">
              Read the refund & warranty policy <Icon name="arrow" className="size-4" />
            </Link>
          </Section>

          {[...product.faqs, ...SETUP_FAQS, ...category.faqs].length > 0 && (
            <Section title="Questions">
              <FaqList faqs={[...product.faqs, ...SETUP_FAQS, ...category.faqs]} />
            </Section>
          )}

          {guides.length > 0 && (
            <Section title="Helpful guides">
              <GuideLinks guides={guides} heading="h3" />
            </Section>
          )}

          <section id="reviews" className="scroll-mt-32">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-xl font-extrabold">Reviews</h2>
              <RatingSummary summary={summary} />
            </div>
            {reviews.length ? (
              <ReviewList reviews={reviews.slice(0, 10)} />
            ) : (
              <div className="card overflow-hidden">
                <div className="flex flex-wrap items-center gap-4 border-b border-edge p-6">
                  <span className="grid size-12 place-items-center rounded-2xl bg-rating/10 text-rating">
                    <Icon name="sparkle" className="size-6" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold">No reviews yet for {product.title}</p>
                    <p className="text-sm text-fg-2">We only publish reviews from customers with a delivered order — never ratings we can&apos;t back up.</p>
                  </div>
                </div>
                <ol className="grid gap-px bg-edge sm:grid-cols-3">
                  {["Order and get it activated on your account", "We send you a private review link after delivery", "Your review shows here with a “Verified purchase” label"].map((t, i) => (
                    <li key={t} className="flex gap-3 bg-panel p-5 text-sm text-fg-2">
                      <span className="font-mono text-xs font-semibold text-lime">0{i + 1}</span>
                      {t}
                    </li>
                  ))}
                </ol>
              </div>
            )}
          </section>
        </div>
      </div>

      {related.length > 0 && (
        <section aria-labelledby="related" className="mt-24">
          <h2 id="related" className="mb-6 text-2xl font-extrabold">
            Pairs well with
          </h2>
          <ProductGrid products={related} />
        </section>
      )}
    </div>
  );
}

/** Every plan side by side: price, monthly equivalent, saving vs the official price, stock. */
function PlanTable({ product }: { product: Product }) {
  const anySaving = product.plans.some((p) => savingPercent(product, p));
  const anyMonthly = product.plans.some((p) => (p.months ?? 0) > 1);
  return (
    <div className="overflow-x-auto rounded-[var(--radius-card)] border border-edge">
      <table className="w-full text-left text-sm sm:min-w-[28rem]">
        <thead className="bg-panel-2 text-xs tracking-wide text-fg-3 uppercase">
          <tr>
            <th scope="col" className="px-3 py-3 sm:px-4 font-semibold">Plan</th>
            <th scope="col" className="px-3 py-3 sm:px-4 font-semibold">Price</th>
            {anyMonthly && <th scope="col" className="px-3 py-3 font-semibold max-sm:hidden sm:px-4">Per month</th>}
            {anySaving && (
              <th scope="col" className="px-3 py-3 font-semibold sm:px-4">
                <span className="sm:hidden">Save</span>
                <span className="max-sm:hidden">vs official</span>
              </th>
            )}
            <th scope="col" className="px-3 py-3 font-semibold max-sm:hidden sm:px-4">Status</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-edge bg-panel">
          {product.plans.map((plan) => {
            const monthly = perMonthCents(plan);
            const saving = savingPercent(product, plan);
            return (
              <tr key={plan.id} className={plan.inStock ? "" : "text-fg-3"}>
                <th scope="row" className="px-3 py-3 font-semibold whitespace-nowrap text-fg sm:px-4">
                  {plan.label}
                  {!plan.inStock && <span className="block text-xs font-normal text-bad sm:hidden">Out of stock</span>}
                </th>
                <td className="px-3 py-3 whitespace-nowrap sm:px-4">
                  <Price cents={plan.priceCents} className="font-mono font-semibold" />
                  {monthly && (plan.months ?? 0) > 1 && (
                    <span className="block text-xs text-fg-3 sm:hidden">
                      <Price cents={monthly} className="font-mono" />/mo
                    </span>
                  )}
                </td>
                {anyMonthly && <td className="px-3 py-3 whitespace-nowrap text-fg-2 max-sm:hidden sm:px-4">{monthly && (plan.months ?? 0) > 1 ? <><Price cents={monthly} className="font-mono" />/mo</> : "—"}</td>}
                {anySaving && <td className="px-3 py-3 whitespace-nowrap sm:px-4">{saving ? <span className="font-semibold text-coral">−{saving}%</span> : <span className="text-fg-3">—</span>}</td>}
                <td className="px-3 py-3 max-sm:hidden sm:px-4">
                  {plan.inStock ? <span className="font-semibold text-good">In stock</span> : <span className="font-semibold text-bad">Out of stock</span>}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="mb-4 text-xl font-extrabold">{title}</h2>
      {children}
    </section>
  );
}

function List({ items, muted }: { items: string[]; muted?: boolean }) {
  return (
    <ul className="space-y-2.5">
      {items.map((item) => (
        <li key={item} className="flex gap-3 text-fg-2">
          {muted ? <span aria-hidden className="mt-2.5 size-1.5 shrink-0 rounded-full bg-fg-3" /> : <Icon name="check" className="mt-0.5 size-4 shrink-0 text-good" />}
          <span className="leading-relaxed">{item}</span>
        </li>
      ))}
    </ul>
  );
}
