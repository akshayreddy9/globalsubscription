import { CURRENCIES } from "@/config/currencies";
import type { Product } from "./types";

/*
 * Our price for every plan = the provider's official price in India + a markup that depends on
 * the plan's length, converted to USD (the store's base currency) at the site's INR rate.
 *
 *   12 months or longer → +30%    6 months → +35%    3 months → +40%    1 month → +50%
 *
 * Official India prices as checked in December 2026. Where the provider has no plan of that
 * length in India, the official monthly price × months is used. Update INDIA_OFFICIAL_INR when a
 * provider changes its price; the next deploy (schema upgrade) or an admin edit applies it.
 */

export const INR_PER_USD = CURRENCIES.find((c) => c.code === "INR")!.rate;

/** Official India price in rupees for each plan id, with where the figure comes from. */
export const INDIA_OFFICIAL_INR: Record<string, { inr: number; basis: string }> = {
  // YouTube Premium (individual, prepaid): ₹159 / 1 mo, ₹459 / 3 mo, ₹1,490 / 12 mo; ₹149 a month billed monthly.
  "ytp-1": { inr: 159, basis: "1-month prepaid" },
  "ytp-3": { inr: 459, basis: "3-month prepaid" },
  "ytp-6": { inr: 894, basis: "no 6-month plan: ₹149 × 6" },
  "ytp-12": { inr: 1490, basis: "12-month prepaid" },
  // Spotify Premium Standard: ₹139 a month, ₹1,390 for 12 months prepaid.
  "sp-1": { inr: 139, basis: "monthly" },
  "sp-3": { inr: 417, basis: "₹139 × 3" },
  "sp-6": { inr: 834, basis: "₹139 × 6" },
  "sp-12": { inr: 1390, basis: "12-month prepaid" },
  // Amazon Prime (includes Prime Video): ₹599 quarterly, ₹1,499 a year.
  "pv-3": { inr: 599, basis: "quarterly" },
  "pv-12": { inr: 1499, basis: "annual" },
  // Google AI Pro: ₹1,950 a month, ₹19,500 a year.
  "gai-1": { inr: 1950, basis: "monthly" },
  "gai-12": { inr: 19500, basis: "annual" },
  // Perplexity Pro: ₹19,900 a year (App Store India; the web charges $200 in USD).
  "pplx-12": { inr: 19900, basis: "annual, App Store India" },
  // Microsoft 365: Personal ₹6,899 a year, Family ₹8,199 a year.
  "m365p-12": { inr: 6899, basis: "annual" },
  "m365f-12": { inr: 8199, basis: "annual" },
  // Duolingo Super: about ₹4,999 a year in the India app stores.
  "duo-12": { inr: 4999, basis: "annual, app store" },
  // NordVPN Basic: about ₹4,149 for 1 year, ₹7,352 for 2 years.
  "nord-12": { inr: 4149, basis: "1-year Basic" },
  "nord-24": { inr: 7352, basis: "2-year Basic" },
  // Bitdefender Total Security, 5 devices, 1 year: MRP ₹1,995.
  "bd-12": { inr: 1995, basis: "MRP, 5 devices 1 year" },
};

/** Markup over the official India price for a plan of this many months. */
export function indiaMarkup(months: number): number {
  if (months >= 12) return 0.3;
  if (months >= 6) return 0.35;
  if (months >= 3) return 0.4;
  return 0.5;
}

/** Our USD price in cents for a plan, or undefined if we have no India price for it. */
export function indiaPriceCents(planId: string, months: number | undefined): number | undefined {
  const official = INDIA_OFFICIAL_INR[planId];
  if (!official || !months) return undefined;
  return Math.round((official.inr * (1 + indiaMarkup(months)) * 100) / INR_PER_USD);
}

/** The product with each plan priced from its official India price (plans without one are unchanged). */
export function withIndiaPricing(product: Product): Product {
  return {
    ...product,
    plans: product.plans.map((plan) => {
      const cents = indiaPriceCents(plan.id, plan.months);
      return cents === undefined ? plan : { ...plan, priceCents: cents };
    }),
  };
}
