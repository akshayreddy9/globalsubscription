import { z } from "zod";
import { CURRENCIES, RATES_AS_OF } from "@/config/currencies";
import { site } from "@/config/site";

/*
 * Store settings, edited in the admin panel and stored in the database. The values in
 * src/config/site.ts are only the first-run defaults.
 * Pure module (no database or Next imports) so client code and tests can use it.
 */

const hhmm = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Use 24-hour HH:MM");
const optionalUrl = z.union([z.literal(""), z.url({ message: "Enter a full URL starting with https://" })]);

export const siteSettingsSchema = z.object({
  name: z.string().trim().min(1).max(40),
  tagline: z.string().trim().min(1).max(160),
  legalEntity: z.string().trim().max(120),
  /** Company / GST / trade-licence number shown in the footer (competitors show theirs to build trust). */
  registration: z.string().trim().max(120),
  address: z.string().trim().max(200),
  /** "About us" page text. Blank lines separate paragraphs. */
  about: z.string().trim().max(4000),
  /** While true, a banner says the catalog and prices are samples. */
  previewMode: z.boolean(),
  contact: z.object({
    email: z.email({ message: "Enter a valid email" }),
    /** International format, digits only. Empty hides WhatsApp. */
    whatsapp: z.string().trim().regex(/^\d{0,15}$/, "Digits only, with country code (e.g. 919876543210)"),
    /** Username without "@". Empty hides Telegram. */
    telegram: z.string().trim().regex(/^[A-Za-z0-9_]{0,32}$/, "Username only, without @"),
    /** Username without "@". Empty hides Instagram. */
    instagram: z.string().trim().regex(/^[A-Za-z0-9_.]{0,30}$/, "Username only, without @"),
  }),
  supportHours: z.object({ timeZone: z.string().min(1), open: hhmm, close: hhmm }),
  /** Typical first reply during team hours, shown next to chat buttons. */
  replyMinutes: z.number().int().min(1).max(1440),
  reviewsUrl: optionalUrl,
  socials: z.array(z.object({ label: z.string().trim().min(1).max(30), url: z.url() })).max(10),
  /** Optional promo strip at the top of every page (e.g. a seasonal sale). */
  announcement: z.object({ enabled: z.boolean(), text: z.string().trim().max(140), href: z.string().trim().max(200) }),
  /** Accepted payment methods, shown as a strip in the footer and cart. */
  paymentMethods: z.array(z.string().trim().min(1).max(30)).max(12),
  orderPrefix: z.string().trim().regex(/^[A-Z]{1,5}$/, "1–5 capital letters"),
  home: z.object({
    heroEyebrow: z.string().trim().max(80),
    heroTitle: z.string().trim().min(1).max(120),
    heroHighlight: z.string().trim().max(60),
    heroSubtitle: z.string().trim().max(300),
    seoTitle: z.string().trim().max(70),
    seoDescription: z.string().trim().max(170),
  }),
  currency: z.object({
    /** Follow the daily exchange rates; when off, the rates below are used as typed. */
    auto: z.boolean(),
    ratesAsOf: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    /** Units per 1 USD for every display currency. */
    rates: z.record(z.string(), z.number().positive()),
  }),
});

export type SiteSettings = z.infer<typeof siteSettingsSchema>;

/** The About text before the switch to set-up on the customer's account; the v7 upgrade replaces it only if unedited. */
export const OLD_ABOUT_PARAGRAPH = "Every plan we sell is activated on an account you already own — by link, code or licence key — and covered for its whole duration. Prices are shown in your currency, and our team works in real hours that we show in your time zone.";
export const NEW_ABOUT_PARAGRAPH = "Every plan we sell is set up by our team on an account you already own — or on a new ready account if you prefer — and covered for its whole duration. Prices are shown in your currency, and our team works in real hours that we show in your time zone.";

export const defaultSettings: SiteSettings = {
  name: site.name,
  tagline: site.tagline,
  legalEntity: site.legalEntity,
  registration: "",
  address: "",
  about: [
    "We started this store because buying premium subscriptions abroad shouldn't mean choosing between paying full price and trusting a stranger with your password.",
    NEW_ABOUT_PARAGRAPH,
    "If anything isn't right, message us. A real person replies.",
  ].join("\n\n"),
  previewMode: site.previewMode,
  contact: { ...site.contact },
  supportHours: { ...site.supportHours },
  replyMinutes: 15,
  reviewsUrl: site.reviewsUrl,
  socials: [],
  announcement: { enabled: false, text: "", href: "" },
  paymentMethods: ["USDT", "Bitcoin", "Ethereum", "Account balance"],
  orderPrefix: "SS",
  home: {
    heroEyebrow: "One store · every country · your currency",
    heroTitle: "Premium subscriptions. Fair prices.",
    heroHighlight: "Anywhere.",
    heroSubtitle: "YouTube Premium, Spotify, Google AI Pro, Microsoft 365 and more — activated on your own account, with prices shown in your currency and delivery within 6 hours.",
    seoTitle: "Premium Subscriptions at Fair Prices, Worldwide",
    seoDescription: "YouTube Premium, Spotify, Netflix, Google AI Pro, Microsoft 365 and more — activated on your own account, priced in your currency, delivered within 6 hours.",
  },
  currency: { auto: true, ratesAsOf: RATES_AS_OF, rates: Object.fromEntries(CURRENCIES.map((c) => [c.code, c.rate])) },
};

/** Fills in any keys added after a store's settings were first saved. */
export function withDefaults(saved: unknown): SiteSettings {
  const s = (saved && typeof saved === "object" ? saved : {}) as Partial<SiteSettings>;
  const merged = {
    ...defaultSettings,
    ...s,
    contact: { ...defaultSettings.contact, ...s.contact },
    supportHours: { ...defaultSettings.supportHours, ...s.supportHours },
    announcement: { ...defaultSettings.announcement, ...s.announcement },
    home: { ...defaultSettings.home, ...s.home },
    currency: { ...defaultSettings.currency, ...s.currency, rates: { ...defaultSettings.currency.rates, ...s.currency?.rates } },
  };
  const parsed = siteSettingsSchema.safeParse(merged);
  return parsed.success ? parsed.data : defaultSettings;
}

/** The subset client components need (no internal fields). */
export interface PublicSettings {
  name: string;
  contact: SiteSettings["contact"];
  supportHours: SiteSettings["supportHours"];
  replyMinutes: number;
  rates: Record<string, number>;
  ratesAsOf: string;
}

/** `live`: the daily exchange rates, used unless the owner chose to set their own. */
export function toPublic(s: SiteSettings, live?: { asOf: string; rates: Record<string, number> }): PublicSettings {
  const { rates, asOf } = s.currency.auto && live ? live : { rates: s.currency.rates, asOf: s.currency.ratesAsOf };
  return { name: s.name, contact: s.contact, supportHours: s.supportHours, replyMinutes: s.replyMinutes, rates, ratesAsOf: asOf };
}
