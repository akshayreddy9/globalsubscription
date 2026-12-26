import Link from "next/link";
import type { ReactNode } from "react";
import type { Faq, Product } from "@/lib/catalog";
import { brandGlyph, brandMonogram, readableInk } from "@/lib/catalog/brand-logo";

/* Presentational building blocks shared across pages. Server-safe (no hooks). */

const ICONS = {
  shield: "M12 3 4.5 6v5.5c0 4.6 3.2 8.4 7.5 9.5 4.3-1.1 7.5-4.9 7.5-9.5V6L12 3Zm-3 9 2.2 2.2L15.5 10",
  globe: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm-9-9h18M12 3c2.3 2.5 3.5 5.5 3.5 9s-1.2 6.5-3.5 9c-2.3-2.5-3.5-5.5-3.5-9S9.7 5.5 12 3Z",
  mail: "M3.5 6.5h17v11h-17v-11Zm0 0L12 13l8.5-6.5",
  key: "M14.5 9.5a4 4 0 1 1-1.2-2.8M13.3 6.7 20 13.4V17h-3v-2h-2v-2h-2",
  search: "m20 20-4.2-4.2M17 10.5a6.5 6.5 0 1 1-13 0 6.5 6.5 0 0 1 13 0Z",
  check: "m5 12.5 4.5 4.5L19 7.5",
  clock: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm0-13.5V12l3 2",
  arrow: "M5 12h14m-5-5 5 5-5 5",
  menu: "M4 7h16M4 12h16M4 17h16",
  x: "m6 6 12 12M18 6 6 18",
  cart: "M3 4h2l2.2 10.5a1.5 1.5 0 0 0 1.5 1.2h8.6a1.5 1.5 0 0 0 1.5-1.1L21 8H6.2M9 20.5h.01M17 20.5h.01",
  bolt: "M13 3 5 13.5h6L10 21l8-10.5h-6L13 3Z",
  refresh: "M20 11a8 8 0 0 0-14.6-4.5L4 8m0-4v4h4m-4 5a8 8 0 0 0 14.6 4.5L20 16m0 4v-4h-4",
  chat: "M4.5 5.5h15v10h-9l-4.5 3.5v-3.5h-1.5v-10Z",
  whatsapp: "M3.5 20.5 5 16.3A8.5 8.5 0 1 1 8.1 19.3L3.5 20.5ZM9 8.2c-.9.9-.6 2.8 1.3 4.8s3.9 2.4 4.8 1.5l.5-.6-1.9-1.4-1 .7c-.8-.3-1.9-1.4-2.2-2.2l.7-1L9.8 7.7 9 8.2Z",
  telegram: "M21 4 3 11l5.5 2.2L17 7l-6.5 8 6 4.5L21 4ZM8.5 13.2l1 5.8 2.7-2.8",
  instagram: "M8 3.5h8A4.5 4.5 0 0 1 20.5 8v8a4.5 4.5 0 0 1-4.5 4.5H8A4.5 4.5 0 0 1 3.5 16V8A4.5 4.5 0 0 1 8 3.5Zm4 12a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7ZM16.8 7.2h.01",
  box: "M12 3 4 7v10l8 4 8-4V7l-8-4Zm0 0v18M4 7l8 4 8-4",
  lock: "M7 11V8a5 5 0 0 1 10 0v3M5.5 11h13v9.5h-13V11Z",
  sparkle: "M12 3v4m0 10v4M3 12h4m10 0h4M6 6l2.5 2.5m7 7L18 18M18 6l-2.5 2.5m-7 7L6 18",
} as const;

export type IconName = keyof typeof ICONS;

export function Icon({ name, className = "size-5" }: { name: IconName; className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d={ICONS[name]} />
    </svg>
  );
}

/** The SureSubs "Guardian" mark: a shield whose point becomes a chat tail, with the S-check inside. */
export function BrandShield({ className = "size-8" }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 64 64" className={className}>
      <path d="M17 5 H47 Q59 5 59 17 V30 C59 45.5 47 56 31 59.6 C25 61 18 62 12 62.6 Q9.3 62.9 10.2 60.3 L11.8 55.4 C7.4 49.6 5 41 5 30 V17 Q5 5 17 5 Z" className="fill-lime" />
      <path
        d="M16 34 L26.5 44.5 C31 49 47 50 47 40.5 C47 31.5 30 33.5 27 26 C24 18.5 33 13.5 44 16.5"
        transform="translate(11.21,9.48) scale(0.66)"
        fill="none"
        strokeWidth="9.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="stroke-lime-ink"
      />
    </svg>
  );
}

/**
 * Mark + wordmark. A two-word name like "SureSubs" is set as the brand does it: the first word in
 * white, the second in chartreuse, Manrope ExtraBold. `compact`: mark only on very narrow screens.
 */
export function Logo({ name, compact = false }: { name: string; compact?: boolean }) {
  const [, first, second] = name.match(/^([A-Z][a-z]+)([A-Z].*)$/) ?? [name, name, ""];
  return (
    <span className="inline-flex items-center gap-2.5">
      <BrandShield className="size-9 shrink-0" />
      <span className={`font-sans text-[1.35rem] font-extrabold tracking-[-0.03em] whitespace-nowrap ${compact ? "max-[359px]:hidden" : ""}`}>
        {first}
        {second && <span className="text-lime">{second}</span>}
      </span>
    </span>
  );
}

/** The two SureSubs promises, as badges: the full-term guarantee and real after-sales support. */
export function GuaranteeBadges({ className = "" }: { className?: string }) {
  return (
    <ul className={`grid gap-2.5 ${className}`}>
      <li className="flex items-center gap-3 rounded-2xl border border-lime/25 bg-gradient-to-br from-evergreen to-evergreen-deep p-3.5">
        <BrandShield className="size-9 shrink-0" />
        <span className="leading-tight">
          <span className="block text-sm font-extrabold">SureSubs Guarantee</span>
          <span className="block text-xs text-fg-2">Fixed, replaced or refunded for the whole term</span>
        </span>
      </li>
      <li className="flex items-center gap-3 rounded-2xl border border-lime/25 bg-gradient-to-br from-evergreen to-evergreen-deep p-3.5">
        <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-lime text-lime-ink">
          <Icon name="chat" className="size-5" />
        </span>
        <span className="leading-tight">
          <span className="block text-sm font-extrabold">After-sales support</span>
          <span className="block text-xs text-fg-2">Real people reply, before and after you pay</span>
        </span>
      </li>
    </ul>
  );
}

/** Points buyers of several subscriptions to the team; bulk discounts are agreed by message. */
export function BulkNote({ className = "" }: { className?: string }) {
  return <ContactNote icon="cart" title="Buying in bulk?" text="Bulk orders can get a discount. Contact us before you order." className={className} />;
}

/** A short question and answer that links to the contact page. */
export function ContactNote({ icon, title, text, className = "" }: { icon: IconName; title: string; text: string; className?: string }) {
  return (
    <Link href="/contact" className={`group flex items-center gap-3 rounded-2xl border border-edge bg-panel-2/40 p-3.5 transition hover:border-lime ${className}`}>
      <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-lime/15 text-lime">
        <Icon name={icon} className="size-5" />
      </span>
      <span className="min-w-0 flex-1 leading-tight">
        <span className="block text-sm font-extrabold">{title}</span>
        <span className="block text-xs text-fg-2">{text}</span>
      </span>
      <Icon name="arrow" className="size-4 shrink-0 text-fg-3 transition group-hover:text-lime" />
    </Link>
  );
}

/** The brand's logo (Simple Icons glyph) in the current text colour, or a monogram when there is none. */
export function BrandMark({ brand, className = "size-6" }: { brand: string; className?: string }) {
  const glyph = brandGlyph(brand);
  if (glyph) {
    return (
      <svg aria-hidden viewBox="0 0 24 24" fill="currentColor" className={className}>
        <path d={glyph.path} />
      </svg>
    );
  }
  const mark = brandMonogram(brand);
  return (
    <svg aria-hidden viewBox="0 0 24 24" className={className}>
      <text x="12" y="12" dy="0.35em" textAnchor="middle" fill="currentColor" fontWeight={800} fontSize={[15, 15, 12, 10.5, 8][mark.length]} letterSpacing={-0.3} className="font-display">
        {mark}
      </text>
    </svg>
  );
}

/** Poster-style product artwork: brand colours, the brand's logo on a glass tile, and a large logo watermark. */
export function ProductArt({ product, size = "card", label }: { product: Pick<Product, "art" | "brand">; size?: "card" | "hero" | "mini" | "banner"; label?: string }) {
  const { from, to } = product.art;
  const ink = readableInk(product.art);
  const dims = {
    mini: "size-14 rounded-xl",
    // @container: the poster's text scales with its own width, so a brand name never splits mid-word on narrow cards.
    card: "@container aspect-[16/10] rounded-[14px] text-base sm:text-lg",
    hero: "aspect-square rounded-[24px] text-3xl sm:text-4xl",
    banner: "h-24 w-full rounded-[16px] text-xl",
  }[size];
  // Glass surfaces are tinted with the ink colour, so they work on light posters (dark ink) and dark ones alike.
  const glass = {
    background: `color-mix(in srgb, ${ink} 14%, transparent)`,
    borderColor: `color-mix(in srgb, ${ink} 28%, transparent)`,
  };
  return (
    <div
      aria-hidden
      className={`relative isolate flex shrink-0 overflow-hidden ${dims}`}
      style={{ background: `radial-gradient(120% 90% at 15% 10%, ${from} 0%, ${to} 78%)`, color: ink }}
    >
      {/* sheen + grain */}
      <div className="absolute inset-0 -z-10 bg-gradient-to-b from-white/15 via-transparent to-black/20" />
      <div className="absolute inset-0 -z-10 opacity-[0.10] [background-image:radial-gradient(currentColor_1px,transparent_1px)] [background-size:14px_14px]" />
      {size === "mini" ? (
        <BrandMark brand={product.brand} className="m-auto size-7 drop-shadow-sm" />
      ) : (
        <>
          <BrandMark
            brand={product.brand}
            className={`absolute -z-10 opacity-[0.16] transition-transform duration-500 group-hover:scale-110 group-hover:-rotate-6 ${
              size === "banner" ? "-right-3 -bottom-8 size-36 -rotate-12" : "-right-[12%] -bottom-[18%] size-[72%] -rotate-12"
            }`}
          />
          {size === "banner" ? (
            <div className="flex w-full items-center gap-4 px-5">
              <span className="grid size-14 shrink-0 place-items-center rounded-2xl border shadow-lg shadow-black/20 backdrop-blur-sm" style={glass}>
                <BrandMark brand={product.brand} className="size-8" />
              </span>
              <span className="min-w-0">
                <span className="block font-mono text-[0.55em] font-semibold tracking-[0.2em] uppercase opacity-80">{label ?? "Premium"}</span>
                <span className="block truncate font-display leading-tight font-bold tracking-tight">{product.brand}</span>
              </span>
            </div>
          ) : (
            <div className={`flex w-full flex-col justify-between p-[7%] ${size === "card" ? "text-[min(1em,7.6cqw)]" : ""}`}>
              <span className="self-start rounded-full border px-[0.8em] py-[0.3em] font-mono text-[0.55em] font-semibold tracking-[0.18em] uppercase backdrop-blur-sm" style={glass}>
                {label ?? "Premium"}
              </span>
              <span className="flex items-center gap-[0.55em]">
                <span className="grid size-[2.4em] shrink-0 place-items-center rounded-[0.7em] border shadow-lg shadow-black/25 backdrop-blur-sm" style={glass}>
                  <BrandMark brand={product.brand} className="size-[1.4em]" />
                </span>
                <span className="max-w-full min-w-0 font-display leading-[1.05] font-bold tracking-tight [overflow-wrap:anywhere]">{product.brand}</span>
              </span>
            </div>
          )}
        </>
      )}
    </div>
  );
}

export function Breadcrumbs({ items }: { items: { name: string; href?: string }[] }) {
  return (
    <nav aria-label="Breadcrumb" className="text-sm text-fg-3">
      <ol className="flex flex-wrap items-center gap-1.5">
        {items.map((item, i) => (
          <li key={item.name} className="flex items-center gap-1.5">
            {i > 0 && <span aria-hidden>/</span>}
            {item.href ? (
              <Link href={item.href} className="hover:text-fg">
                {item.name}
              </Link>
            ) : (
              <span aria-current="page" className="text-fg-2">
                {item.name}
              </span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}

export function JsonLd({ data }: { data: object | null }) {
  if (!data) return null;
  // `<` is escaped so content can never close the script tag.
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }} />;
}

export function FaqList({ faqs }: { faqs: Faq[] }) {
  return (
    <div className="space-y-3">
      {faqs.map((f) => (
        <details key={f.q} className="card group px-5 open:border-edge-2 open:bg-panel-2">
          <summary className="flex cursor-pointer items-center justify-between gap-6 py-4 text-left font-semibold">
            <span>{f.q}</span>
            <span aria-hidden className="faq-icon grid size-7 shrink-0 place-items-center rounded-full border border-edge-2 text-lg leading-none text-lime transition-transform">
              +
            </span>
          </summary>
          <p className="pr-10 pb-5 leading-relaxed text-fg-2">{f.a}</p>
        </details>
      ))}
    </div>
  );
}

export function SectionHeading({ eyebrow, title, action, id, intro }: { eyebrow?: string; title: string; action?: ReactNode; id?: string; intro?: ReactNode }) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div className="max-w-2xl">
        {eyebrow && <p className="eyebrow mb-3">{eyebrow}</p>}
        <h2 id={id} className="text-2xl font-extrabold sm:text-[2rem] sm:leading-tight">
          {title}
        </h2>
        {intro && <div className="mt-3 text-fg-2">{intro}</div>}
      </div>
      {action}
    </div>
  );
}

export function PageHeader({ eyebrow, title, intro, children }: { eyebrow?: string; title: string; intro?: string; children?: ReactNode }) {
  return (
    <header className="relative overflow-hidden border-b border-edge">
      <div aria-hidden className="absolute -top-40 left-1/2 -z-10 h-80 w-[60rem] -translate-x-1/2 rounded-full bg-lime/10 blur-3xl" />
      <div className="container-x py-12 sm:py-16">
        {children}
        {eyebrow && <p className="eyebrow mb-3">{eyebrow}</p>}
        <h1 className="text-3xl font-extrabold sm:text-5xl">{title}</h1>
        {intro && <p className="mt-4 max-w-2xl text-lg leading-relaxed text-fg-2">{intro}</p>}
      </div>
    </header>
  );
}
