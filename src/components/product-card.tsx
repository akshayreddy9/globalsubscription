import Link from "next/link";
import { bestSaving, cheapestPlan, deliveryLabels, isInStock, perMonthCents, type Availability, type Product } from "@/lib/catalog";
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
  const monthly = perMonthCents(product.plans.reduce((a, b) => ((b.months ?? 0) > (a.months ?? 0) && b.inStock ? b : a)));
  const saving = bestSaving(product);
  const inStock = isInStock(product);

  return (
    <article className="group relative flex h-full flex-col rounded-[22px] border border-edge bg-panel p-2.5 transition duration-200 hover:-translate-y-0.5 hover:border-edge-2 hover:bg-panel-2">
      <div className="relative">
        <ProductArt product={product} label={deliveryLabels[product.delivery.method].short} />
        {/* Badges sit top-right so they never cover the logo and brand name at the bottom of the art. */}
        <div className="absolute top-3 right-3 flex flex-col items-end gap-1.5">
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
            <Price cents={plan.priceCents} className="font-mono text-xl font-semibold" />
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
