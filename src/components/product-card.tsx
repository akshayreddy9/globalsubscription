import Link from "next/link";
import { bestSaving, cheapestPlan, isInStock, officialPriceCents, perMonthCents, savingPercent, type Availability, type Product } from "@/lib/catalog";
import { getRatingsBySlug, type ReviewSummary } from "@/lib/data";
import { paths } from "@/lib/seo";
import { DealPrice, Price } from "./prefs";
import { Stars } from "./reviews";
import { Icon, ProductArt } from "./ui";

export function availabilityShort(a: Availability): string {
  if (a.kind === "worldwide") return "Worldwide";
  if (a.kind === "except") return "Worldwide*";
  return `${a.countries.length} countries`;
}

export function ProductCard({ product, rating }: { product: Product; rating?: ReviewSummary }) {
  const plan = cheapestPlan(product);
  const monthly = perMonthCents(product.plans.reduce((a, b) => ((b.months ?? 0) > (a.months ?? 0) && b.inStock ? b : a)));
  const saving = bestSaving(product);
  const inStock = isInStock(product);
  const hero = Boolean(product.heroRank);

  return (
    <article
      className={`group relative flex h-full flex-col rounded-[22px] border bg-panel p-2.5 transition duration-200 hover:-translate-y-0.5 hover:bg-panel-2 ${hero ? "border-transparent" : "border-edge hover:border-edge-2"}`}
      style={hero ? heroGlow(product) : undefined}
    >
      <div className="relative">
        <ProductArt product={product} label={plan.label} />
        {/* Badges sit top-right so they never cover the logo and brand name at the bottom of the art. */}
        <div className="absolute top-3 right-3 flex flex-col items-end gap-1.5">
          {hero && !product.badge && (
            <span className="inline-flex items-center gap-1 rounded-full bg-lime px-2.5 py-1 text-[11px] font-extrabold tracking-wide text-lime-ink uppercase shadow-lg shadow-black/30">
              <StarGlyph /> Top pick
            </span>
          )}
          {product.badge && <span className="rounded-full bg-lime px-2.5 py-1 text-[11px] font-extrabold tracking-wide text-lime-ink uppercase shadow-lg shadow-black/30">{product.badge}</span>}
          {saving && <span className="rounded-full bg-night/85 px-2.5 py-1 text-xs font-bold text-coral shadow-lg shadow-black/30 backdrop-blur">Save up to {saving}%</span>}
        </div>
      </div>
      <div className="flex flex-1 flex-col px-2.5 pt-4 pb-2">
        <h3 className="font-display text-base font-semibold">
          <Link href={paths.product(product.slug)} className="after:absolute after:inset-0 after:rounded-[22px]">
            {product.title}
          </Link>
        </h3>
        {rating && rating.count > 0 && (
          <p className="mt-1 flex items-center gap-1.5 text-xs text-fg-2">
            <Stars rating={rating.average} className="size-3.5" />
            <span className="font-semibold text-fg">{rating.average.toFixed(1)}</span>
            <span className="text-fg-3">({rating.count})</span>
          </p>
        )}
        <p className="mt-1.5 line-clamp-2 text-sm leading-relaxed text-fg-2">{product.tagline}</p>
        <div className="mt-auto flex items-end justify-between gap-3 pt-5">
          <div>
            <span className="block text-[11px] font-semibold tracking-wide text-fg-3 uppercase">From</span>
            <DealPrice cents={plan.priceCents} officialCents={officialPriceCents(product, plan)} pct={savingPercent(product, plan)} />
            {monthly && monthly < plan.priceCents && (
              <span className="block text-xs text-fg-3">
                as low as <Price cents={monthly} />
                /mo
              </span>
            )}
          </div>
          <div className="flex flex-col items-end gap-1.5 text-xs">
            <span className="inline-flex items-center gap-1 text-fg-2">
              <Icon name="globe" className="size-3.5" />
              {availabilityShort(product.availability)}
            </span>
            {inStock ? (
              <span className="inline-flex items-center gap-1 font-semibold text-good">
                <Icon name="bolt" className="size-3.5" />
                In stock
              </span>
            ) : (
              <span className="font-semibold text-bad">Out of stock</span>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}

/** Brand-coloured outline and glow for hero products. */
function heroGlow(product: Product): React.CSSProperties {
  const c = product.art.from;
  return { boxShadow: `0 0 0 1.5px color-mix(in srgb, ${c} 70%, transparent), 0 20px 60px -24px ${c}` };
}

function StarGlyph({ className = "size-3" }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 24 24" fill="currentColor" className={className}>
      <path d="m12 2.5 2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3l-5.9 3.3 1.3-6.6-4.9-4.6 6.6-.8L12 2.5Z" />
    </svg>
  );
}

/** Large spotlight cards for the hero products on the home page. */
export async function TopPicks({ products }: { products: Product[] }) {
  const ratings = await getRatingsBySlug();
  return (
    <ul className="grid gap-5 md:grid-cols-3">
      {products.map((p, i) => {
        const plan = cheapestPlan(p);
        const saving = bestSaving(p);
        const rating = ratings[p.slug];
        return (
          <li key={p.id}>
            <article className="group relative flex h-full flex-col overflow-hidden rounded-[26px] bg-panel p-3 transition duration-300 hover:-translate-y-1" style={heroGlow(p)}>
              <div aria-hidden className="pointer-events-none absolute -top-24 left-1/2 -z-0 size-72 -translate-x-1/2 rounded-full opacity-25 blur-3xl transition-opacity duration-300 group-hover:opacity-40" style={{ background: p.art.from }} />
              <div className="relative">
                <ProductArt product={p} label={plan.label} />
                <span className="absolute top-3 right-3 inline-flex items-center gap-1 rounded-full bg-lime px-2.5 py-1 text-[11px] font-extrabold tracking-wide text-lime-ink uppercase shadow-lg shadow-black/30">
                  <StarGlyph /> #{i + 1} pick
                </span>
              </div>
              <div className="relative flex flex-1 flex-col px-2 pt-5 pb-2">
                <h3 className="font-display text-xl font-semibold">
                  <Link href={paths.product(p.slug)} className="after:absolute after:inset-0 after:rounded-[26px]">
                    {p.title}
                  </Link>
                </h3>
                {rating && rating.count > 0 && (
                  <p className="mt-1 flex items-center gap-1.5 text-xs text-fg-2">
                    <Stars rating={rating.average} className="size-3.5" />
                    <span className="font-semibold text-fg">{rating.average.toFixed(1)}</span>
                    <span className="text-fg-3">({rating.count})</span>
                  </p>
                )}
                <p className="mt-2 text-sm leading-relaxed text-fg-2">{p.tagline}</p>
                <div className="mt-auto flex flex-wrap items-end justify-between gap-x-3 gap-y-4 pt-6">
                  <div>
                    <span className="block text-[11px] font-semibold tracking-wide text-fg-3 uppercase">From</span>
                    <DealPrice cents={plan.priceCents} officialCents={officialPriceCents(p, plan)} pct={savingPercent(p, plan)} size="lg" />
                    {saving && <span className="block text-xs font-semibold text-coral">Save up to {saving}%</span>}
                  </div>
                  <span className="btn btn-primary pointer-events-none text-sm whitespace-nowrap">
                    Choose plan <Icon name="arrow" className="size-4" />
                  </span>
                </div>
              </div>
            </article>
          </li>
        );
      })}
    </ul>
  );
}

/** Product cards with ratings from real, approved reviews (shown only when a product has some). */
export async function ProductGrid({ products }: { products: Product[] }) {
  const ratings = await getRatingsBySlug();
  return (
    <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {products.map((p) => (
        <li key={p.id}>
          <ProductCard product={p} rating={ratings[p.slug]} />
        </li>
      ))}
    </ul>
  );
}
