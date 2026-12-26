/**
 * Store identity and contact channels. Everything customer-facing that names the business
 * or links to support reads from here.
 * These are first-run defaults only: the live values are edited in Admin → Store settings.
 */
export const site = {
  name: "SureSubs",
  tagline: "Trusted subscriptions at fair prices, with real after-sales support.",
  url: process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000",
  legalEntity: "SureSubs (trading name — legal entity to be confirmed)",
  /** While true, a banner says the catalog and prices are samples. */
  previewMode: true,

  contact: {
    email: "support@suresubs.com",
    /** WhatsApp number in international format, digits only (e.g. "919876543210"). Empty hides WhatsApp. */
    whatsapp: "919346340568",
    /** Telegram username without "@". Empty hides Telegram. */
    telegram: "",
    /** Instagram username without "@". Empty hides Instagram. */
    instagram: "",
  },

  /** Hours the delivery team works. Shown to visitors converted into their own time zone. */
  supportHours: { timeZone: "Asia/Kolkata", open: "09:00", close: "23:59" },

  /** Public review profile (e.g. Trustpilot). Empty until one exists. */
  reviewsUrl: "",

  /** Social profiles, used for Organization `sameAs` and the footer. */
  socials: [] as { label: string; url: string }[],
};
