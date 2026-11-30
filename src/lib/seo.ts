import { site } from "@/config/site";
import { cheapestPlan, isInStock, priceRange, type Category, type Product } from "@/lib/catalog";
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
  reviews: () => "/reviews",
  policy: (slug: string) => `/policies/${slug}`,
};

export function absoluteUrl(path: string): string {
  return new URL(path, site.url).toString();
}

/* ---------- Structured data (JSON-LD) ---------- */
/* Only facts that are visible on the page. No ratings until genuine reviews exist. */

type JsonLd = Record<string, unknown>;

export function organizationLd(): JsonLd {
  return { "@context": "https://schema.org", "@type": "Organization", name: site.name, url: site.url, email: site.contact.email };
}

export function websiteLd(): JsonLd {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: site.name,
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

export function productLd(product: Product, category: Category): JsonLd {
  const { low, high } = priceRange(product);
  return {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.title,
    description: product.tagline,
    brand: { "@type": "Brand", name: product.brand },
    category: category.name,
    sku: product.id,
    url: absoluteUrl(paths.product(product.slug)),
    offers: {
      "@type": "AggregateOffer",
      priceCurrency: "USD",
      lowPrice: centsToDecimal(low),
      highPrice: centsToDecimal(high),
      offerCount: product.plans.length,
      availability: isInStock(product) ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
      seller: { "@type": "Organization", name: site.name },
    },
  };
}

export function itemListLd(products: Product[]): JsonLd {
  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    itemListElement: products.map((p, i) => ({ "@type": "ListItem", position: i + 1, url: absoluteUrl(paths.product(p.slug)), name: p.title })),
  };
}

export function productDescription(product: Product): string {
  const from = isInStock(product) ? ` From ${formatUsd(cheapestPlan(product).priceCents)}.` : "";
  return `${product.tagline}${from}`.slice(0, 160);
}
