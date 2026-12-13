import type { ProductInput } from "@/lib/catalog/schema";
import type { Product } from "@/lib/catalog/types";

/* Editable product drafts for the admin product form (shared by server pages and the client form). */

export type ProductDraft = Omit<ProductInput, "id"> & { id: string };

export function toDraft(p: Product, active: boolean): ProductDraft {
  return {
    id: p.id,
    slug: p.slug,
    title: p.title,
    brand: p.brand,
    category: p.category,
    tagline: p.tagline,
    description: p.description,
    art: p.art,
    delivery: p.delivery,
    availability: p.availability,
    plans: p.plans.map((pl) => ({ id: pl.id, label: pl.label, months: pl.months, priceCents: pl.priceCents, inStock: pl.inStock })),
    officialMonthlyCents: p.officialMonthlyCents,
    requirements: p.requirements,
    steps: p.steps,
    goodToKnow: p.goodToKnow,
    warranty: p.warranty,
    faqs: p.faqs,
    related: p.related,
    featured: p.featured,
    heroRank: p.heroRank,
    badge: p.badge ?? "",
    seoTitle: p.seoTitle ?? "",
    seoDescription: p.seoDescription ?? "",
    active,
  };
}

export function blankDraft(category: string): ProductDraft {
  return {
    id: "",
    slug: "",
    title: "",
    brand: "",
    category,
    tagline: "",
    description: [""],
    art: { from: "#2b6cff", to: "#0a0f2a", ink: "#ffffff" },
    delivery: { method: "activation_link", time: "Usually within 15 minutes during team hours." },
    availability: { kind: "worldwide" },
    plans: [
      { id: "", label: "1 month", months: 1, priceCents: 499, inStock: true },
      { id: "", label: "12 months", months: 12, priceCents: 3999, inStock: true },
    ],
    officialMonthlyCents: undefined,
    requirements: ["An account of your own with the provider"],
    steps: ["Place your order and pay the confirmed total.", "We send your activation link or code.", "Open it while signed in to your own account."],
    goodToKnow: [],
    warranty: "Covered for the full plan duration. If the service stops working through no action of yours, we fix it, replace it, or refund the unused time.",
    faqs: [],
    related: [],
    featured: false,
    heroRank: undefined,
    badge: "",
    seoTitle: "",
    seoDescription: "",
    active: false,
  };
}
