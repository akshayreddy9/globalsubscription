/**
 * Store identity and contact channels. Everything customer-facing that names the business
 * or links to support reads from here.
 * TODO(launch): replace the placeholder name, domain, email and channels with real ones.
 */
export const site = {
  name: "Northkey",
  tagline: "Premium subscriptions at fair prices, delivered anywhere.",
  url: process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000",
  legalEntity: "Northkey (trading name — legal entity to be confirmed)",
  /** While true, a banner says the catalog and prices are samples. */
  previewMode: true,

  contact: {
    email: "support@example.com",
    /** WhatsApp number in international format, digits only (e.g. "919876543210"). Empty hides WhatsApp. */
    whatsapp: "",
    /** Telegram username without "@". Empty hides Telegram. */
    telegram: "",
  },

  /** Hours the delivery team works. Shown to visitors converted into their own time zone. */
  supportHours: { timeZone: "Asia/Kolkata", open: "09:00", close: "23:59" },

  /** Public review profile (e.g. Trustpilot). Empty until one exists. */
  reviewsUrl: "",

  /** Social profiles, used for Organization `sameAs` and the footer. */
  socials: [] as { label: string; url: string }[],
};
