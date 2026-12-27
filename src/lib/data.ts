import { cacheLife, cacheTag } from "next/cache";
import type { Policy } from "@/lib/content";
import { readContent, readPolicies, readRedirects, readSettings, type StoreContent } from "@/lib/db/repo";
import { readRates, type LiveRates } from "@/lib/rates";
import type { SiteSettings } from "@/lib/settings/schema";
import { TAGS } from "@/lib/tags";
import { readReviews, recentOrderCounts } from "@/lib/db/ops";

/* Cached reads for settings and editorial content (server components only). */

export async function getSettings(): Promise<SiteSettings> {
  "use cache";
  cacheLife("max");
  cacheTag(TAGS.settings);
  return readSettings();
}

/** Today's exchange rates; the scheduled job expires this when it saves new ones. */
export async function getRates(): Promise<LiveRates> {
  "use cache";
  cacheLife("max");
  cacheTag(TAGS.rates);
  return readRates();
}

export async function getContent(): Promise<StoreContent> {
  "use cache";
  cacheLife("max");
  cacheTag(TAGS.content);
  return readContent();
}

export async function listPolicies(): Promise<Policy[]> {
  "use cache";
  cacheLife("max");
  cacheTag(TAGS.content);
  return readPolicies();
}

export async function getPolicy(slug: string): Promise<Policy | undefined> {
  return (await listPolicies()).find((p) => p.slug === slug);
}

export async function listRedirects(): Promise<Record<string, string>> {
  "use cache";
  cacheLife("max");
  cacheTag(TAGS.redirects);
  return readRedirects();
}

/* ---------- Reviews and order counters ---------- */

export interface PublicReview {
  id: number;
  createdAt: string;
  productSlug: string;
  name: string;
  country: string | null;
  rating: number;
  body: string;
  reply: string | null;
}

/** Approved reviews only — every one comes from a delivered order. */
export async function listApprovedReviews(): Promise<PublicReview[]> {
  "use cache";
  cacheLife("max");
  cacheTag(TAGS.reviews);
  const rows = await readReviews({ status: "approved" });
  return rows.map(({ id, createdAt, productSlug, name, country, rating, body, reply }) => ({ id, createdAt, productSlug, name, country, rating, body, reply }));
}

export interface ReviewSummary {
  count: number;
  average: number;
}

export function summarise(reviews: Pick<PublicReview, "rating">[]): ReviewSummary {
  const count = reviews.length;
  return { count, average: count ? Math.round((reviews.reduce((s, r) => s + r.rating, 0) / count) * 10) / 10 : 0 };
}

/** Rating summary per product slug, from approved reviews only. */
export async function getRatingsBySlug(): Promise<Record<string, ReviewSummary>> {
  const reviews = await listApprovedReviews();
  const by: Record<string, PublicReview[]> = {};
  for (const r of reviews) (by[r.productSlug] ??= []).push(r);
  return Object.fromEntries(Object.entries(by).map(([slug, list]) => [slug, summarise(list)]));
}

/** Paid or delivered orders per product over the last 30 days, refreshed hourly. */
export async function getRecentOrderCounts(): Promise<Record<string, number>> {
  "use cache";
  cacheLife("hours");
  cacheTag(TAGS.orders);
  return recentOrderCounts(30);
}
