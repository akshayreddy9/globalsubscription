import type { MetadataRoute } from "next";
import { listCategories, listProducts } from "@/lib/catalog";
import { listPolicies } from "@/lib/data";
import { absoluteUrl, paths } from "@/lib/seo";

/**
 * Indexable URLs only: no cart, tracking, search or filter URLs, and policies only once a
 * lawyer has reviewed them.
 */
export async function buildSitemap(): Promise<MetadataRoute.Sitemap> {
  const [products, categories, policies] = await Promise.all([listProducts(), listCategories(), listPolicies()]);
  const entry = (path: string, lastModified?: string) => ({ url: absoluteUrl(path), lastModified });
  return [
    entry(paths.home()),
    entry(paths.shop()),
    ...categories.map((c) => entry(paths.category(c.slug))),
    ...products.map((p) => entry(paths.product(p.slug), p.updatedAt)),
    entry(paths.help()),
    entry(paths.contact()),
    entry(paths.about()),
    entry(paths.request()),
    entry(paths.resellers()),
    ...policies.filter((p) => p.reviewed).map((p) => entry(paths.policy(p.slug), p.updated)),
  ];
}
