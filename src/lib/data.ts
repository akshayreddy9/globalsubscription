import { cacheLife, cacheTag } from "next/cache";
import type { Policy } from "@/lib/content";
import { readContent, readPolicies, readRedirects, readSettings, type StoreContent } from "@/lib/db/repo";
import type { SiteSettings } from "@/lib/settings/schema";
import { TAGS } from "@/lib/tags";

/* Cached reads for settings and editorial content (server components only). */

export async function getSettings(): Promise<SiteSettings> {
  "use cache";
  cacheLife("max");
  cacheTag(TAGS.settings);
  return readSettings();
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
