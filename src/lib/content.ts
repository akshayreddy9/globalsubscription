import type { Faq } from "@/lib/catalog";

/*
 * Editorial content. Stands in for the CMS until the admin panel exists.
 * Policy pages are drafts: `reviewed: false` shows a notice and sets noindex until a lawyer
 * has approved the text.
 */

export const homeFaqs: Faq[] = [
  {
    q: "Do I get my own account, or a shared one?",
    a: "Your own. Every plan is activated on an account you own and control — through an activation link, a code or a licence key. We never sell shared logins and never ask for your password.",
  },
  {
    q: "Which countries do you sell to?",
    a: "We sell the same services to customers everywhere. Some providers restrict where their service works, so each product shows a country check — pick your country at the top of the page and you'll see straight away whether it works for you.",
  },
  {
    q: "Which currency will I pay in?",
    a: "Orders are priced and charged in US dollars. We show an estimate in your local currency to make comparison easy; your bank sets the final conversion.",
  },
  {
    q: "How fast is delivery?",
    a: "Most orders are delivered within 15 minutes during our team's working hours, which we show in your local time. Orders placed outside those hours are delivered as soon as the team is back.",
  },
  {
    q: "What if something stops working?",
    a: "Every plan has a warranty shown on its page. If it stops working through no action of yours, we fix it, replace it or refund the unused time.",
  },
  {
    q: "Are you affiliated with these brands?",
    a: "No. We're an independent reseller. Brand names are used only to identify products, and all trademarks belong to their owners.",
  },
];

/**
 * "Is this safe?" — the #1 worry of buyers in this market (competitors answer it with
 * "Is this legal?" and "Is Primingo legit?" pages). Plain answers, no claims we can't back.
 */
export interface SafetyPoint {
  icon: "key" | "lock" | "refresh" | "shield";
  title: string;
  body: string;
}

export const safetyPoints: SafetyPoint[] = [
  { icon: "key", title: "It's your account", body: "We activate the plan on an account you already own, using a link, code or key. Your history, playlists and settings stay yours." },
  { icon: "lock", title: "We never ask for passwords", body: "No step of any order needs your password. If anyone claiming to be us asks for one, don't share it — report it to us." },
  { icon: "refresh", title: "Covered for the whole plan", body: "If a plan stops working through no action of yours, we fix it, replace it or refund the unused days — not just for 24 hours." },
  { icon: "shield", title: "You pay after we confirm", body: "Our team confirms availability first, then sends a secure payment link with the exact total. Nothing is charged before that." },
];

export interface Policy {
  slug: string;
  title: string;
  summary: string;
  reviewed: boolean;
  updated: string;
  sections: { heading: string; body: string[] }[];
}

export const policies: Policy[] = [
  {
    slug: "delivery",
    title: "Digital Delivery Policy",
    summary: "How and when orders are delivered.",
    reviewed: false,
    updated: "2026-11-17",
    sections: [
      { heading: "How delivery works", body: ["Every product states its delivery method: an activation link, a redemption code, a licence key, or set-up by our team. Everything is delivered to your own account. Nothing is shipped physically."] },
      { heading: "When", body: ["Each product page shows its delivery time. Our team's working hours are shown in your local time across the site. Orders received outside those hours are delivered when the team is back online.", "An order is only processed once payment has been confirmed."] },
      { heading: "If delivery is late", body: ["If we can't deliver within the stated time, contact us with your order number and you can choose to wait or receive a full refund."] },
    ],
  },
  {
    slug: "refunds",
    title: "Refund & Warranty Policy",
    summary: "When you get your money back, and how warranties work.",
    reviewed: false,
    updated: "2026-11-17",
    sections: [
      { heading: "Before delivery", body: ["You can cancel any order that hasn't been delivered for a full refund."] },
      { heading: "Codes and keys", body: ["If a code or key doesn't work when you first redeem it, we replace it or refund you in full."] },
      { heading: "Plan warranty", body: ["Plans with a duration are covered for that whole duration. If a plan stops working through no action of yours, we fix it, replace it, or refund the unused time — calculated per day."] },
      { heading: "What isn't covered", body: ["Problems caused by changes you make to the account that the product page warns against, or by breaking the provider's terms."] },
    ],
  },
  {
    slug: "privacy",
    title: "Privacy Policy",
    summary: "What we collect and why.",
    reviewed: false,
    updated: "2026-11-17",
    sections: [
      { heading: "What we collect", body: ["Your email address, the contact details you choose to give us (such as WhatsApp or Telegram), and your order details. We never ask for passwords to third-party services.", "Your country and currency choices are stored only in your own browser."] },
      { heading: "Your rights", body: ["You can ask for a copy of your data or ask us to delete it by contacting support. Some order records must be kept for tax and accounting purposes."] },
    ],
  },
  {
    slug: "terms",
    title: "Terms of Service",
    summary: "The terms that apply when you buy from us.",
    reviewed: false,
    updated: "2026-11-17",
    sections: [
      { heading: "Who we are", body: ["We're an independent reseller of digital subscriptions and codes. We're not affiliated with the brands whose products we sell."] },
      { heading: "Prices", body: ["Prices are set and charged in US dollars. Local-currency prices are estimates for convenience."] },
      { heading: "Using products", body: ["Products must be used in line with the provider's own terms, including the country availability shown on the product page."] },
    ],
  },
];

export function getPolicy(slug: string): Policy | undefined {
  return policies.find((p) => p.slug === slug);
}
