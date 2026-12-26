import type { z } from "zod";
import { formatUsd } from "@/lib/money";

/*
 * Validates an admin form and explains problems in plain words ("Enter a product name") instead
 * of zod's own ("Too small: expected string to have >=2 characters"). Messages written in a
 * schema still win; this only fills in the ones a schema doesn't give.
 */

/** What each field is called, by path without row numbers ("plans.label"). */
type Names = Record<string, string>;

const faq = (root: string): Names => ({ [`${root}.q`]: "a question", [`${root}.a`]: "an answer" });

export const FIELD_NAMES = {
  product: {
    title: "a product name",
    brand: "a brand name",
    slug: "a web address",
    category: "a category",
    tagline: "a tagline",
    description: "a paragraph",
    "delivery.time": "a delivery time",
    plans: "a plan",
    "plans.label": "a plan name",
    "plans.months": "a number of months",
    "plans.priceCents": "a price",
    officialMonthlyCents: "an official price",
    requirements: "some text",
    steps: "some text",
    goodToKnow: "some text",
    warranty: "a warranty text",
    ...faq("faqs"),
    related: "a related product",
    heroRank: "a position",
    badge: "a badge",
    seoTitle: "a search title",
    seoDescription: "a search description",
  },
  category: { slug: "a web address", name: "a category name", blurb: "a short blurb", intro: "an intro", seoTitle: "a search title", seoDescription: "a search description", ...faq("faqs") },
  policy: { slug: "a web address", title: "a policy title", summary: "a summary", sections: "a section", "sections.heading": "a section heading", "sections.body": "a section text" },
  content: { ...faq("homeFaqs"), "safetyPoints.title": "a title", "safetyPoints.body": "an explanation" },
  settings: {
    name: "a store name",
    tagline: "a tagline",
    legalEntity: "a legal name",
    registration: "a registration number",
    address: "an address",
    about: "an about text",
    "supportHours.timeZone": "a time zone",
    replyMinutes: "a reply time",
    socials: "a social profile",
    "socials.label": "a profile name",
    "socials.url": "a profile link",
    "announcement.text": "a message",
    "announcement.href": "a link",
    paymentMethods: "a payment method",
    "home.heroEyebrow": "a small line",
    "home.heroTitle": "a headline",
    "home.heroHighlight": "a highlighted text",
    "home.heroSubtitle": "a sub-headline",
    "home.seoTitle": "a search title",
    "home.seoDescription": "a search description",
    "currency.ratesAsOf": "a date",
    "currency.rates": "an exchange rate",
  },
  reseller: { name: "a name", contact: "an email or WhatsApp number", note: "a note", discountPct: "a discount", amountCents: "an amount" },
} satisfies Record<string, Names>;

/** What one row of a list is called: "Plan 2: Enter a plan name". */
const ROWS: Record<string, string> = { plans: "Plan", faqs: "Question", homeFaqs: "Question", safetyPoints: "Point", sections: "Section", description: "Paragraph", requirements: "Line", steps: "Step", goodToKnow: "Note", socials: "Profile", paymentMethods: "Method" };

const isRow = (p: PropertyKey) => typeof p === "number";

function phrase(issue: z.core.$ZodRawIssue, names: Names): string {
  const path = (issue.path ?? []).filter((p) => !isRow(p)).map(String);
  const named = names[path.join(".")] ?? (path[0] === "currency" ? names["currency.rates"] : undefined) ?? "a value";
  const bare = named.replace(/^(an?|some) /, "");
  const Name = bare[0].toUpperCase() + bare.slice(1);
  const amount = (n: number | bigint) => (path.at(-1)?.endsWith("Cents") ? formatUsd(Number(n)) : String(n));
  const s = (n: number | bigint) => (Number(n) === 1 ? "" : "s");
  switch (issue.code) {
    case "too_small":
      if (issue.origin === "array") return `Add at least ${Number(issue.minimum) === 1 ? named.replace(/^an? /, "one ") : `${issue.minimum} rows`}.`;
      if (issue.origin === "string") return issue.input ? `${Name} needs at least ${issue.minimum} character${s(issue.minimum)}.` : `Enter ${named}.`;
      return issue.inclusive === false ? `${Name} must be more than ${amount(issue.minimum)}.` : `${Name} must be at least ${amount(issue.minimum)}.`;
    case "too_big":
      if (issue.origin === "array") return `You can add at most ${issue.maximum}.`;
      if (issue.origin === "string") return `${Name} can be at most ${issue.maximum} characters.`;
      return `${Name} can be at most ${amount(issue.maximum)}.`;
    case "invalid_type":
      return issue.expected === "int" ? `${Name} must be a whole number.` : `Enter ${named}.`;
    case "invalid_format":
      return issue.format === "url" ? "Enter a full link starting with https://" : `Check the ${bare}.`;
    default:
      return `Check the ${bare}.`;
  }
}

/**
 * Errors are keyed by the form field they belong to: the first part of the path, or with
 * `nested` the full path up to a list row ("contact.email").
 */
export function checkForm<T extends z.ZodType>(schema: T, input: unknown, names: Names, nested = false): { ok: true; data: z.output<T> } | { ok: false; errors: Record<string, string> } {
  const parsed = schema.safeParse(input, { error: (issue) => phrase(issue as z.core.$ZodRawIssue, names) });
  if (parsed.success) return { ok: true, data: parsed.data };
  const errors: Record<string, string> = {};
  for (const issue of parsed.error.issues) {
    const row = issue.path.findIndex(isRow);
    const key = (nested ? issue.path.slice(0, row < 0 ? undefined : row).map(String).join(".") : String(issue.path[0] ?? "")) || "_";
    const label = row === 1 ? ROWS[String(issue.path[0])] : undefined;
    errors[key] ??= label ? `${label} ${Number(issue.path[1]) + 1}: ${issue.message}` : issue.message;
  }
  return { ok: false, errors };
}
