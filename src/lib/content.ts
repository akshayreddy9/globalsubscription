import type { Faq } from "@/lib/catalog";

/*
 * Editorial content. Stands in for the CMS until the admin panel exists.
 * Policy pages are drafts: `reviewed: false` shows a notice and sets noindex until a lawyer
 * has approved the text.
 */

export const homeFaqs: Faq[] = [
  {
    q: "Do I get my own account, or a shared one?",
    a: "Your own. Our team signs in to your account and activates the plan directly on it, so your history and settings stay yours. If your account has extra security or you'd rather not share it, we give you a brand-new account with the subscription already active. We never sell shared logins.",
  },
  {
    q: "How is my sign-in kept safe?",
    a: "You enter your account's email and password (and a backup code if it has 2-step verification) at checkout. They're encrypted the moment you send them, only our team can see them, and they're deleted as soon as your order is done — after 7 days at the latest. We sign in once, activate the plan and sign out. Change your password afterwards.",
  },
  {
    q: "Which countries do you sell to?",
    a: "We sell the same services to customers everywhere. Some providers restrict where their service works, so each product page lists the countries it works in, and the country checker on the home page shows what works where you live.",
  },
  {
    q: "Which currency will I pay in?",
    a: "Orders are priced and charged in US dollars. We show an estimate in your local currency to make comparison easy; your bank sets the final conversion.",
  },
  {
    q: "How fast is delivery?",
    a: "Every order is ready within 6 hours of payment during our team's working hours, which we show in your local time — most are much quicker. Orders paid outside those hours are done as soon as the team is back.",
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
  { icon: "key", title: "It's your account", body: "We activate the plan directly on an account you already own, so your history, playlists and settings stay yours. Or choose a brand-new ready account." },
  { icon: "lock", title: "Your sign-in, encrypted", body: "The email and password you give us are encrypted, seen only by our team, used once to activate your plan and deleted when the order is done. Change your password afterwards." },
  { icon: "refresh", title: "Covered for the whole plan", body: "If a plan stops working through no action of yours, we fix it, set it up again or refund the unused days — not just for 24 hours." },
  { icon: "shield", title: "Ready within 6 hours", body: "Every order is set up within 6 hours of payment during team hours, and we message you the moment it's active." },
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
    updated: "2026-12-13",
    sections: [
      { heading: "How delivery works", body: ["We don't send links, codes, keys or gift cards. Our team signs in to your own account and activates the plan directly on it, or, if you choose, gives you a brand-new account with the plan already active. Nothing is shipped physically.", "For your own account, you give us its email, password and, if it has 2-step verification, a backup code at checkout. They are encrypted on receipt, seen only by our team, used to activate the plan and deleted when the order is delivered, cancelled or refunded — after 7 days at the latest. Please change your password once we're done."] },
      { heading: "When", body: ["Every order is ready within 6 hours of payment during team hours. Our team's working hours are shown in your local time across the site. Orders received outside those hours are delivered when the team is back online.", "An order is only processed once payment has been confirmed."] },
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
      { heading: "If we can't activate it", body: ["If we can't activate the plan on your account, we offer a new ready account with the plan on it, or a full refund."] },
      { heading: "Plan warranty", body: ["Plans with a duration are covered for that whole duration. If a plan stops working through no action of yours, we fix it, set it up again, or refund the unused time — calculated per day."] },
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
      { heading: "What we collect", body: ["Your email address, the contact details you choose to give us (such as WhatsApp or Telegram), the email of the account you want upgraded, and your order details.", "If you ask us to set up your own account, its sign-in details (email, password and an optional 2-step-verification backup code). These are stored encrypted, are visible only to our team, are used only to activate your plan, and are deleted when your order is delivered, cancelled or refunded — after 7 days at the latest. They are never included in emails or chat messages.", "Your currency choice is stored only in your own browser."] },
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
      { heading: "Who we are", body: ["We're an independent reseller of digital subscriptions, activated on our customers' own accounts. We're not affiliated with the brands whose products we sell."] },
      { heading: "Prices", body: ["Prices are set and charged in US dollars. Local-currency prices are estimates for convenience."] },
      { heading: "Using products", body: ["Products must be used in line with the provider's own terms, including the country availability shown on the product page."] },
    ],
  },
];

export function getPolicy(slug: string): Policy | undefined {
  return policies.find((p) => p.slug === slug);
}
