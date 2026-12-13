/** Category slugs are managed in the admin panel, so any URL-safe string is valid. */
export type CategorySlug = string;

export interface Faq {
  q: string;
  a: string;
}

export interface Category {
  slug: CategorySlug;
  name: string;
  blurb: string;
  /** Distinct intro copy for the category page (avoids thin pages). */
  intro: string;
  /** Accent used for the category's artwork. */
  hue: string;
  seoTitle: string;
  seoDescription: string;
  faqs: Faq[];
}

/**
 * How an order reaches the customer. Everything sold now is "account_setup": our team activates
 * the plan on the customer's own account (or a new ready account). The other values are kept only
 * so older saved products and orders still read correctly.
 */
export type DeliveryMethod = "account_setup" | "activation_link" | "redemption_code" | "licence_key" | "manual";

/** Where the service can be used. Shown on the product page and checked against the visitor's country. */
export type Availability = { kind: "worldwide" } | { kind: "except"; countries: string[] } | { kind: "only"; countries: string[] };

export interface Plan {
  id: string;
  label: string;
  months?: number;
  /** Price in US cents. */
  priceCents: number;
  inStock: boolean;
}

export interface Product {
  id: string;
  slug: string;
  title: string;
  brand: string;
  category: CategorySlug;
  tagline: string;
  description: string[];
  /** Brand-adjacent colours for the product's poster art (the logo comes from brand-logo.ts). */
  art: { from: string; to: string; ink: string };
  delivery: { method: DeliveryMethod; time: string };
  availability: Availability;
  plans: Plan[];
  /**
   * Provider's own list price per month in US cents, used for "save X%" claims.
   * Must be verified against the provider's site before launch; omit to show no savings.
   */
  officialMonthlyCents?: number;
  requirements: string[];
  steps: string[];
  goodToKnow: string[];
  warranty: string;
  faqs: Faq[];
  related: string[];
  featured: boolean;
  /** Hero product: shown first everywhere, in this order (1 = first), and highlighted. */
  heroRank?: number;
  updatedAt: string;
  /** Optional card tag such as "Bestseller" or "New" (set in the admin). */
  badge?: string;
  /** Optional overrides for the search title and description. */
  seoTitle?: string;
  seoDescription?: string;
}
