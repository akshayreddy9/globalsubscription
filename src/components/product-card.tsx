import Link from "next/link";
import { bestSaving, cheapestPlan, isInStock, officialPriceCents, perMonthCents, savingPercent, type Availability, type Product } from "@/lib/catalog";
import { getRatingsBySlug, type ReviewSummary } from "@/lib/data";
import { paths } from "@/lib/seo";
import { Price } from "./prefs";
import { Stars } from "./reviews";
import { Icon, ProductArt } from "./ui";

export function availabilityShort(a: Availability): string {
  if (a.kind === "worldwide") return "Worldwide";
  if (a.kind === "except") return "Worldwide*";
  return `${a.countries.length} countries`;
}

export function ProductCard({ product, rating }: { product: Product; rating?: ReviewSummary }) {
  const plan = cheapestPlan(product);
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
        <h3 className="font-display text-base font-extrabold">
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
        <div className="mt-auto pt-5">
          <PricePanel product={product} />
          <div className="mt-3 flex items-center justify-between gap-3 px-1 text-xs">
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

/**
 * The card's price: the cheapest plan in large type with the official price struck through and
 * a "Save X%" tag, then a "best value" strip with the per-month price of the longest plan.
 */
function PricePanel({ product, size = "md" }: { product: Product; size?: "md" | "lg" }) {
  const plan = cheapestPlan(product);
  const official = officialPriceCents(product, plan);
  const pct = savingPercent(product, plan);
  const inStock = product.plans.filter((p) => p.inStock);
  const longest = (inStock.length ? inStock : product.plans).reduce((a, b) => ((b.months ?? 0) > (a.months ?? 0) ? b : a));
  const monthly = (longest.months ?? 0) >= 3 ? perMonthCents(longest) : undefined;
  const longestPct = savingPercent(product, longest);
  const sameAsCheapest = longest.id === plan.id;

  return (
    <div className="@container relative overflow-hidden rounded-2xl border border-white/[0.07] bg-gradient-to-br from-lime/[0.08] via-night/40 to-coral/[0.07] p-3.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-semibold tracking-wide text-fg-3 uppercase">
          From <span className="normal-case">· {plan.label}</span>
        </span>
        {pct && (
          <span className="rounded-full bg-gradient-to-r from-coral to-[#ff9a5c] px-2 py-0.5 text-[11px] font-extrabold tracking-wide whitespace-nowrap text-night shadow-md shadow-coral/25">
            SAVE {pct}%
          </span>
        )}
      </div>
      <div className="mt-1 flex flex-wrap items-baseline gap-x-2.5">
        <Price cents={plan.priceCents} className={`font-mono font-bold tracking-tight whitespace-nowrap text-lime ${size === "lg" ? "text-4xl" : "text-[2rem] leading-tight"}`} />
        {official && (
          <span className="text-sm whitespace-nowrap text-fg-3">
            <Price cents={official} className="font-mono line-through decoration-coral/80 decoration-2" />
            <span className="sr-only"> official price</span>
          </span>
        )}
      </div>
      {monthly && (
        <div className="mt-3 flex items-center justify-between gap-2 rounded-xl border border-lime/20 bg-night/70 px-2.5 py-2 text-xs">
          <span className="inline-flex min-w-0 items-center gap-1.5 text-fg-2">
            <Icon name="sparkle" className="size-3.5 shrink-0 text-lime" />
            <span className="truncate">
              {sameAsCheapest ? (
                "Works out to"
              ) : (
                <>
                  <span className="hidden @[17rem]:inline">Best value · </span>
                  {longest.label}
                </>
              )}
            </span>
          </span>
          <span className="whitespace-nowrap">
            <Price cents={monthly} className="font-mono text-sm font-bold text-fg" />
            <span className="text-fg-3">/mo</span>
            {!sameAsCheapest && longestPct && <span className="ml-1.5 font-bold text-lime">−{longestPct}%</span>}
          </span>
        </div>
      )}
    </div>
  );
}

/**
 * A compact price panel for narrow tiles (the home page "Popular now" slider): "SAVE X%" tag,
 * price with the official price struck through, and the longest plan's price per month.
 */
export function CompactPricePanel({ product }: { product: Product }) {
  const plan = cheapestPlan(product);
  const official = officialPriceCents(product, plan);
  const pct = savingPercent(product, plan);
  const inStock = product.plans.filter((p) => p.inStock);
  const longest = (inStock.length ? inStock : product.plans).reduce((a, b) => ((b.months ?? 0) > (a.months ?? 0) ? b : a));
  const monthly = (longest.months ?? 0) >= 3 ? perMonthCents(longest) : undefined;

  return (
    <div className="@container mt-2 rounded-xl border border-white/[0.07] bg-gradient-to-br from-lime/[0.08] via-night/40 to-coral/[0.07] p-2.5">
      <div className="flex flex-wrap items-center justify-between gap-1">
        <span className="text-[10px] font-semibold tracking-wide text-fg-3 uppercase">From</span>
        {pct && (
          <span className="rounded-full bg-gradient-to-r from-coral to-[#ff9a5c] px-1.5 py-px text-[10px] font-extrabold tracking-wide whitespace-nowrap text-night">SAVE {pct}%</span>
        )}
      </div>
      <div className="flex flex-wrap items-baseline gap-x-1.5">
        <Price cents={plan.priceCents} className="font-mono text-[1.6rem] leading-tight font-bold tracking-tight whitespace-nowrap text-lime" />
        {official && (
          <span className="text-xs whitespace-nowrap text-fg-3">
            <Price cents={official} className="font-mono line-through decoration-coral/80 decoration-2" />
            <span className="sr-only"> official price</span>
          </span>
        )}
      </div>
      {monthly && (
        <p className="mt-1.5 flex items-center gap-1 border-t border-white/[0.07] pt-1.5 text-[11px] text-fg-2">
          <Icon name="sparkle" className="size-3 shrink-0 text-lime" />
          <span className="truncate">
            <Price cents={monthly} className="font-mono font-bold text-fg" />
            /mo <span className="text-fg-3">· {longest.months} mo</span>
          </span>
        </p>
      )}
    </div>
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
                <h3 className="font-display text-xl font-extrabold">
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
                <div className="mt-auto flex flex-col gap-4 pt-6">
                  <PricePanel product={p} size="lg" />
                  <span className="btn btn-primary pointer-events-none self-start text-sm whitespace-nowrap">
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
