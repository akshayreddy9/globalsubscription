import { z } from "zod";
import type { Product } from "./types";

/*
 * Validation for everything edited in the admin panel. The rules mirror the store's honesty
 * commitments: every duration priced separately and rising with length, prices as integer
 * cents. Art is colours only; brand logos are matched by name in brand-logo.ts.
 */

export const slugSchema = z
  .string()
  .trim()
  .min(2, "At least 2 characters")
  .max(80)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Lowercase letters, numbers and single hyphens only (e.g. spotify-premium)");

const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/, "Use a hex colour like #1ed760");
const lines = z.array(z.string().trim().min(1).max(400)).max(30);

export const faqSchema = z.object({ q: z.string().trim().min(3).max(200), a: z.string().trim().min(3).max(1500) });

export const planSchema = z.object({
  id: z.string().trim().max(60).optional().default(""),
  label: z.string().trim().min(1, "Plan name is required").max(40),
  months: z.number().int().min(1).max(60).optional(),
  priceCents: z.number().int().min(1, "Price must be above 0").max(10_000_00),
  inStock: z.boolean(),
});

const availabilitySchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("worldwide") }),
  z.object({ kind: z.literal("except"), countries: z.array(z.string().regex(/^[A-Z]{2}$/)).min(1, "List at least one country") }),
  z.object({ kind: z.literal("only"), countries: z.array(z.string().regex(/^[A-Z]{2}$/)).min(1, "List at least one country") }),
]);

export const productSchema = z
  .object({
    id: z.string().trim().max(60).optional().default(""),
    slug: slugSchema,
    title: z.string().trim().min(2).max(80),
    brand: z.string().trim().min(1).max(40),
    category: slugSchema,
    tagline: z.string().trim().min(10, "Write a short one-line pitch (10+ characters)").max(200),
    description: z.array(z.string().trim().min(1).max(1500)).min(1, "Add at least one paragraph").max(12),
    art: z.object({ from: hex, to: hex, ink: hex }),
    delivery: z.object({ method: z.enum(["account_setup", "activation_link", "redemption_code", "licence_key", "manual"]), time: z.string().trim().min(3).max(200) }),
    availability: availabilitySchema,
    plans: z.array(planSchema).min(1, "Add at least one plan").max(12),
    officialMonthlyCents: z.number().int().positive().optional(),
    requirements: lines,
    steps: lines,
    goodToKnow: lines,
    warranty: z.string().trim().min(10).max(800),
    faqs: z.array(faqSchema).max(20),
    related: z.array(z.string()).max(8),
    featured: z.boolean(),
    heroRank: z.number().int().min(1).max(9).optional(),
    badge: z.string().trim().max(20).optional(),
    seoTitle: z.string().trim().max(70).optional(),
    seoDescription: z.string().trim().max(170).optional(),
    active: z.boolean(),
  })
  .superRefine((p, ctx) => {
    const labels = p.plans.map((pl) => pl.label.toLowerCase());
    if (new Set(labels).size !== labels.length) ctx.addIssue({ code: "custom", path: ["plans"], message: "Two plans have the same name." });
    const timed = p.plans.filter((pl) => pl.months).sort((a, b) => a.months! - b.months!);
    for (let i = 1; i < timed.length; i++) {
      if (timed[i].months === timed[i - 1].months) ctx.addIssue({ code: "custom", path: ["plans"], message: `Two plans are ${timed[i].months} months long.` });
      else if (timed[i].priceCents <= timed[i - 1].priceCents)
        ctx.addIssue({ code: "custom", path: ["plans"], message: `The ${timed[i].label} plan must cost more than the ${timed[i - 1].label} plan.` });
    }
  });

export type ProductInput = z.infer<typeof productSchema>;

export const categorySchema = z.object({
  slug: slugSchema,
  name: z.string().trim().min(2).max(40),
  blurb: z.string().trim().min(2).max(60),
  intro: z.string().trim().min(20, "Write a short intro (20+ characters) — it helps the page rank").max(1200),
  hue: hex,
  seoTitle: z.string().trim().min(5).max(70),
  seoDescription: z.string().trim().min(20).max(170),
  faqs: z.array(faqSchema).max(20),
});

export const policySchema = z.object({
  slug: slugSchema,
  title: z.string().trim().min(3).max(80),
  summary: z.string().trim().min(5).max(200),
  reviewed: z.boolean(),
  sections: z.array(z.object({ heading: z.string().trim().min(2).max(120), body: z.array(z.string().trim().min(1).max(3000)).min(1) })).min(1).max(30),
});

export const contentSchema = z.object({
  homeFaqs: z.array(faqSchema).max(30),
  safetyPoints: z
    .array(z.object({ icon: z.enum(["key", "lock", "refresh", "shield"]), title: z.string().trim().min(2).max(60), body: z.string().trim().min(10).max(300) }))
    .max(8),
});

/** "Spotify Premium!" → "spotify-premium" */
export function slugify(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

/** Gives every plan a stable id (kept when already set, so carts keep working). */
export function assignPlanIds(slug: string, plans: { id?: string; label: string; months?: number }[]): string[] {
  const used = new Set<string>();
  const prefix = slug.split("-").map((w) => w[0]).join("").slice(0, 6) || "plan";
  return plans.map((p) => {
    let id = p.id?.trim() || `${prefix}-${p.months ?? slugify(p.label)}`;
    let n = 2;
    while (used.has(id)) id = `${p.id?.trim() || `${prefix}-${p.months ?? slugify(p.label)}`}-${n++}`;
    used.add(id);
    return id;
  });
}

/** Formats zod issues as { "plans": "message", ... } for form display. */
export function issuesToErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.length ? String(issue.path[0]) : "_";
    out[key] ??= issue.message;
  }
  return out;
}

/** Turns validated form input into a stored product (keeps ids so carts and links keep working). */
export function toProduct(input: ProductInput, id: string): { product: Product; active: boolean } {
  const { active, badge, seoTitle, seoDescription, officialMonthlyCents, heroRank, ...rest } = input;
  const planIds = assignPlanIds(input.slug, input.plans);
  const product: Product = {
    ...rest,
    id,
    plans: input.plans.map((p, i) => ({ id: planIds[i], label: p.label, ...(p.months ? { months: p.months } : {}), priceCents: p.priceCents, inStock: p.inStock })),
    related: input.related.filter((s) => s !== input.slug),
    updatedAt: new Date().toISOString().slice(0, 10),
    ...(officialMonthlyCents ? { officialMonthlyCents } : {}),
    ...(badge ? { badge } : {}),
    ...(heroRank ? { heroRank } : {}),
    ...(seoTitle ? { seoTitle } : {}),
    ...(seoDescription ? { seoDescription } : {}),
  };
  return { product, active };
}
