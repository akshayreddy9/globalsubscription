import { site } from "@/config/site";
import { cheapestPlan, isInStock, type Category, type Product } from "@/lib/catalog/logic";
import type { SiteSettings } from "@/lib/settings/schema";
import type { Guide } from "@/lib/guides";
import { centsToDecimal, formatUsd } from "@/lib/money";

/* ---------- URLs ---------- */

export const paths = {
  home: () => "/",
  shop: () => "/shop",
  category: (slug: string) => `/category/${slug}`,
  product: (slug: string) => `/product/${slug}`,
  cart: () => "/cart",
  track: () => "/track-order",
  contact: () => "/contact",
  help: () => "/help",
  guides: () => "/guides",
  guide: (slug: string) => `/guides/${slug}`,
  reviews: () => "/reviews",
  policy: (slug: string) => `/policies/${slug}`,
  request: () => "/request",
  about: () => "/about",
  resellers: () => "/resellers",
  account: () => "/account",
};

/** Sharing tags every page needs. A page's own openGraph replaces the layout's, so it has to repeat them. */
export function openGraphBase(s: Pick<SiteSettings, "name">) {
  return { type: "website", siteName: s.name, locale: "en" } as const;
}

export function absoluteUrl(path: string): string {
  return new URL(path, site.url).toString();
}

/* ---------- Structured data (JSON-LD) ---------- */
/* Only facts that are visible on the page. No ratings until genuine reviews exist. */

type JsonLd = Record<string, unknown>;

type SeoSettings = Pick<SiteSettings, "name" | "contact" | "socials" | "reviewsUrl">;

export function organizationLd(s: SeoSettings): JsonLd {
  const sameAs = [...s.socials.map((x) => x.url), s.reviewsUrl].filter(Boolean);
  const contactPoint = [
    { "@type": "ContactPoint", contactType: "customer support", email: s.contact.email, availableLanguage: ["English"] },
    ...(s.contact.whatsapp ? [{ "@type": "ContactPoint", contactType: "customer support", telephone: `+${s.contact.whatsapp}`, availableLanguage: ["English"] }] : []),
  ];
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: s.name,
    url: site.url,
    logo: absoluteUrl("/logo.png"),
    email: s.contact.email,
    contactPoint,
    ...(sameAs.length ? { sameAs } : {}),
  };
}

export function faqLd(faqs: { q: string; a: string }[]): JsonLd | null {
  if (faqs.length === 0) return null;
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
  };
}

export function websiteLd(s: Pick<SiteSettings, "name">): JsonLd {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: s.name,
    url: site.url,
    inLanguage: "en",
    potentialAction: {
      "@type": "SearchAction",
      target: `${absoluteUrl(paths.shop())}?q={search_term_string}`,
      "query-input": "required name=search_term_string",
    },
  };
}

export function breadcrumbLd(items: { name: string; path: string }[]): JsonLd {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, i) => ({ "@type": "ListItem", position: i + 1, name: item.name, item: absoluteUrl(item.path) })),
  };
}

export function articleLd(guide: Guide, s: Pick<SiteSettings, "name">): JsonLd {
  const publisher = { "@type": "Organization", name: s.name, url: site.url, logo: { "@type": "ImageObject", url: absoluteUrl("/logo.png") } };
  return {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: guide.title,
    description: guide.description,
    image: absoluteUrl("/opengraph-image.png"),
    datePublished: guide.published,
    dateModified: guide.updated,
    inLanguage: "en",
    mainEntityOfPage: absoluteUrl(paths.guide(guide.slug)),
    author: publisher,
    publisher,
  };
}

/**
 * Product structured data. Ratings are only included when real, approved reviews exist and are
 * shown on the same page, as Google requires — never invented or copied.
 */
export function productLd(
  product: Product,
  category: Category,
  s: Pick<SiteSettings, "name">,
  reviews: { name: string; rating: number; body: string; createdAt: string }[] = [],
): JsonLd {
  return {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.title,
    description: product.tagline,
    brand: { "@type": "Brand", name: product.brand },
    category: category.name,
    sku: product.id,
    url: absoluteUrl(paths.product(product.slug)),
    // Product rich results need an image. Next adds a code to the address of opengraph-image.tsx
    // that can't be known here, so the same picture is also served at this fixed address.
    image: absoluteUrl(`${paths.product(product.slug)}/share-image`),
    // One Offer per plan: Google's product results read Offer, not AggregateOffer.
    offers: product.plans.map((plan) => ({
      "@type": "Offer",
      name: `${product.title} — ${plan.label}`,
      sku: plan.id,
      price: centsToDecimal(plan.priceCents),
      priceCurrency: "USD",
      availability: plan.inStock ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
      url: absoluteUrl(paths.product(product.slug)),
      seller: { "@type": "Organization", name: s.name },
    })),
    ...(reviews.length
      ? {
          aggregateRating: {
            "@type": "AggregateRating",
            ratingValue: (reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length).toFixed(1),
            reviewCount: reviews.length,
            bestRating: 5,
            worstRating: 1,
          },
          review: reviews.slice(0, 10).map((r) => ({
            "@type": "Review",
            author: { "@type": "Person", name: r.name },
            datePublished: r.createdAt.slice(0, 10),
            reviewBody: r.body,
            reviewRating: { "@type": "Rating", ratingValue: r.rating, bestRating: 5, worstRating: 1 },
          })),
        }
      : {}),
  };
}

/**
 * Search title: "<Product> — <durations> from <price> | Own Account", trimmed to fit ~60
 * characters once the "| <Store>" template suffix is added. Durations and price are words
 * people actually search ("1 year", "price").
 */
export function productTitle(product: Product, s: Pick<SiteSettings, "name">): string {
  if (product.seoTitle) return product.seoTitle;
  const plans = product.plans.filter((p) => p.inStock).length ? product.plans.filter((p) => p.inStock) : product.plans;
  const from = formatUsd(cheapestPlan(product).priceCents);
  const months = plans.map((p) => p.months).filter((m): m is number => Boolean(m));
  const durations = months.length
    ? months.length === 1
      ? months[0] % 12 === 0 ? `${months[0] / 12} Year` : `${months[0]} Month`
      : `${months.slice(0, -1).join(", ")} & ${months.at(-1)} Months`
    : "";
  const budget = 60 - ` | ${s.name}`.length;
  const candidates = [
    durations && `${product.title} ${durations} from ${from} | Own Account`,
    `${product.title} from ${from} | Own Account`,
    `${product.title} from ${from}`,
    product.title,
  ].filter(Boolean) as string[];
  return candidates.find((t) => t.length <= budget) ?? product.title;
}

export function itemListLd(products: Product[]): JsonLd {
  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    itemListElement: products.map((p, i) => ({ "@type": "ListItem", position: i + 1, url: absoluteUrl(paths.product(p.slug)), name: p.title })),
  };
}

export function productDescription(product: Product): string {
  if (product.seoDescription) return product.seoDescription;
  const from = isInStock(product) ? ` From ${formatUsd(cheapestPlan(product).priceCents)}.` : "";
  const full = `${product.tagline}${from} Set up on your own account, full-term warranty.`;
  if (full.length <= 160) return full;
  return `${product.tagline}${from}`.slice(0, 160);
}
