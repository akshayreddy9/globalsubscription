import type { Category, Faq, Product } from "./types";

/*
 * How every order is delivered: our team signs in to the customer's own account and activates the
 * plan there, or, if the customer prefers (or their account has security issues), gives them a
 * brand-new account with the plan already on it. No activation links, codes, keys or gift cards.
 *
 * Used by the sample catalog (seed.ts) and by the schema v7 upgrade, which rewrites the live
 * products' delivery copy to match.
 */

export const SETUP_TIME = "Ready within 6 hours of payment during team hours. Orders paid outside team hours are done as soon as the team is back.";

export const SETUP_WARRANTY =
  "Covered for the full plan duration. If the plan stops working through no action of yours, we fix it, set it up again, or refund the unused time.";

export const SETUP_STEPS = [
  "Choose your plan and place your order.",
  "At checkout, enter your account's email and password — plus a backup code if it has 2-step verification, so we can sign in without an OTP. Or choose a brand-new ready account.",
  "Your sign-in is encrypted the moment you send it and only our team can see it.",
  "After payment, we sign in, activate the plan and tell you when it's ready — within 6 hours during team hours.",
  "Change your password once we're done. Your sign-in details are deleted as soon as the order is complete.",
];

/** Shared FAQs about the set-up itself, added to every product's own FAQs. */
export const SETUP_FAQS: Faq[] = [
  {
    q: "Why do you need to sign in to my account?",
    a: "We activate the plan ourselves, directly on your account, so nothing can go wrong with links or codes. A team member signs in once, turns the plan on and signs out. Your details are encrypted, deleted when the order is done, and you change your password afterwards.",
  },
  {
    q: "What is a backup code and why do you ask for it?",
    a: "If your account has 2-step verification, signing in normally sends you a one-time code (OTP). A backup code is a single-use code from your account's security settings that lets us sign in without waking you up for an OTP. For Google: myaccount.google.com → Security → 2-Step Verification → Backup codes.",
  },
  {
    q: "What if my account has extra security or I'd rather not share it?",
    a: "Choose “a new ready account” at checkout. We give you a fresh email account with the subscription already active, and you use it straight away.",
  },
];

/** The product-specific parts that mentioned links, codes or keys. */
export const ACCOUNT_SETUP_COPY: Record<string, Pick<Product, "description" | "requirements" | "faqs" | "related">> = {
  "youtube-premium": {
    description: [
      "YouTube Premium removes ads across YouTube and YouTube Music, lets videos keep playing with the screen off, and lets you download for offline viewing.",
      "We activate it directly on your Google account, so your history, subscriptions and playlists stay as they are. Prefer not to share your account? We can give you a new Google account with Premium already on it.",
    ],
    requirements: ["A Google account without an active YouTube Premium plan — or choose a new ready account"],
    faqs: [{ q: "Can I use it on my TV and phone?", a: "Yes, Premium works anywhere you're signed in to the same Google account." }],
    related: ["spotify-premium", "prime-video", "google-ai-pro"],
  },
  "prime-video": {
    description: [
      "Prime Video membership activated directly on your Amazon account by our team — or on a new ready account if you prefer. Catalogue and sports rights vary by country.",
    ],
    requirements: ["An Amazon account — or choose a new ready account"],
    faqs: [],
    related: ["youtube-premium", "spotify-premium"],
  },
  "spotify-premium": {
    description: [
      "Spotify Premium Individual for a fixed number of months, activated directly on your existing account. Your library, playlists and recommendations stay untouched.",
      "When the plan ends, your account returns to Spotify Free unless you renew.",
    ],
    requirements: ["A Spotify account not on a Family or Duo plan — or choose a new ready account"],
    faqs: [],
    related: ["youtube-premium", "prime-video"],
  },
  "google-ai-pro": {
    description: [
      "Google AI Pro gives your Google account access to Google's advanced AI models in the Gemini app and across Gmail and Docs, plus 2 TB of cloud storage.",
      "Activated directly on your own Google account by our team — no family-group joining, no shared logins.",
    ],
    requirements: ["A personal Google account (not Workspace) — or choose a new ready account", "Age 18+"],
    faqs: [],
    related: ["perplexity-pro", "microsoft-365-personal"],
  },
  "perplexity-pro": {
    description: ["Perplexity Pro for 12 months, activated directly on your own Perplexity account by our team."],
    requirements: ["A Perplexity account without an active Pro plan — or choose a new ready account"],
    faqs: [],
    related: ["google-ai-pro"],
  },
  "microsoft-365-personal": {
    description: ["A genuine 12-month Microsoft 365 Personal plan, activated directly on your own Microsoft account. If you already have Microsoft 365, it's extended."],
    requirements: ["A Microsoft account — or choose a new ready account", "Windows, macOS, iOS or Android"],
    faqs: [],
    related: ["microsoft-365-family", "duolingo-super"],
  },
  "microsoft-365-family": {
    description: ["Share with up to five others — each person uses their own Microsoft account and storage. We activate the plan on the owner's account; you invite your family from there."],
    requirements: ["A Microsoft account for the plan owner — or choose a new ready account"],
    faqs: [],
    related: ["microsoft-365-personal"],
  },
  "duolingo-super": {
    description: ["Duolingo Super activated directly on your own Duolingo account, keeping your streak and progress."],
    requirements: ["A Duolingo account — or choose a new ready account"],
    faqs: [],
    related: ["microsoft-365-personal"],
  },
  nordvpn: {
    description: ["NordVPN activated directly on your own Nord Account. Use it on up to 10 devices at once."],
    requirements: ["A Nord Account (free to create) — or choose a new ready account"],
    faqs: [],
    related: ["bitdefender-total-security"],
  },
  "bitdefender-total-security": {
    description: ["A genuine 1-year plan for Windows, macOS, Android and iOS, activated in your own Bitdefender Central account."],
    requirements: ["A Bitdefender Central account — or choose a new ready account"],
    faqs: [],
    related: ["nordvpn"],
  },
};

/** Gift cards aren't sold any more: they're hidden (not deleted) so old orders still show them. */
export const RETIRED_PRODUCTS = ["netflix-gift-card", "apple-gift-card"];

export const SETUP_DELIVERY: Product["delivery"] = { method: "account_setup", time: SETUP_TIME };

/** A product as sold now: set up on the customer's account, with copy to match. */
export function withAccountSetup(p: Product): Product {
  const copy = ACCOUNT_SETUP_COPY[p.slug];
  return {
    ...p,
    ...(copy ?? {}),
    delivery: SETUP_DELIVERY,
    steps: SETUP_STEPS,
    warranty: SETUP_WARRANTY,
  };
}

/** Category copy that mentioned codes, keys or gift cards. The v7 upgrade applies it to the live categories. */
export const CATEGORY_SETUP_COPY: Record<string, Partial<Pick<Category, "name" | "intro" | "seoTitle" | "seoDescription" | "faqs">>> = {
  streaming: {
    name: "Entertainment",
    intro: "Premium video subscriptions set up on your own account by our team. Each plan shows the official price, your discount and the countries it works in — before you pay.",
    seoTitle: "Entertainment Subscriptions — YouTube Premium, Prime Video & More",
    seoDescription: "YouTube Premium and Prime Video plans activated on your own account by our team. Official price, discount, country availability and warranty shown up front.",
    faqs: [
      { q: "Do I keep my own account?", a: "Yes. We activate the plan on your existing account, so your history and settings stay. If you'd rather not share it, we give you a new ready account instead." },
      { q: "What if my plan stops working?", a: "Plans are covered by the warranty shown on each product. We fix it, set it up again or refund the unused time." },
    ],
  },
  music: {
    intro: "Music plans activated on your own account by our team, so your playlists and library stay exactly where they are.",
    seoDescription: "Spotify Premium and music plans activated on your own account. Clear durations, discounts, warranty and country availability.",
    faqs: [{ q: "Will I lose my playlists?", a: "No. We activate the plan on your existing account, so everything stays in place." }],
  },
  productivity: {
    intro: "Office suites, learning apps and work tools, activated on your own account by our team.",
    seoDescription: "Microsoft 365, Duolingo and productivity subscriptions activated on your own account. Delivery time, discount and warranty shown up front.",
  },
  "vpn-security": {
    intro: "VPN and antivirus plans activated on your own account, with the number of devices and the plan length on every product.",
    seoDescription: "VPN and antivirus plans activated on your own account. Device limits, plan length, discount and warranty listed on every product.",
  },
};
