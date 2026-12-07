import { cacheLife, cacheTag } from "next/cache";
import { readCategories, readProducts } from "@/lib/db/repo";
import { TAGS } from "@/lib/tags";
import type { Category, Product } from "./types";

export * from "./logic";

/*
 * Cached catalog read API for server components. Data lives in the database and is edited
 * in the admin panel; every admin save expires the "catalog" tag, so changes show on the
 * next request. Client components must import "@/lib/catalog/logic" instead.
 */

export async function listCategories(): Promise<Category[]> {
  "use cache";
  cacheLife("max");
  cacheTag(TAGS.catalog);
  return readCategories();
}

export async function getCategory(slug: string): Promise<Category | undefined> {
  return (await listCategories()).find((c) => c.slug === slug);
}

/** Active products only (inactive ones are hidden from the store but kept in the admin). */
export async function listProducts(): Promise<Product[]> {
  "use cache";
  cacheLife("max");
  cacheTag(TAGS.catalog);
  return (await readProducts()).map((r) => r.product);
}

export async function getProduct(slug: string): Promise<Product | undefined> {
  return (await listProducts()).find((p) => p.slug === slug);
}

export async function getProductsBySlugs(slugs: string[]): Promise<Product[]> {
  const all = await listProducts();
  return slugs.map((s) => all.find((p) => p.slug === s)).filter((p): p is Product => Boolean(p));
}
