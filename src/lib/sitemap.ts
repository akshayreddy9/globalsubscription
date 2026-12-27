import type { MetadataRoute } from "next";
import { listCategories, listProducts } from "@/lib/catalog";
import { listPolicies } from "@/lib/data";
import { publicGuides } from "@/lib/guides";
import { absoluteUrl, paths } from "@/lib/seo";

/**
 * Indexable URLs only: no cart, tracking, search or filter URLs, policies only once a
 * lawyer has reviewed them, and guides only once the owner has approved them.
 */
export async function buildSitemap(): Promise<MetadataRoute.Sitemap> {
  const [products, categories, policies] = await Promise.all([listProducts(), listCategories(), listPolicies()]);
  const entry = (path: string, lastModified?: string) => ({ url: absoluteUrl(path), lastModified });
  const guides = publicGuides().filter((g) => g.approved);
  return [
    entry(paths.home()),
    entry(paths.shop()),
    ...categories.map((c) => entry(paths.category(c.slug))),
    ...products.map((p) => entry(paths.product(p.slug), p.updatedAt)),
    ...(guides.length ? [entry(paths.guides())] : []),
    ...guides.map((g) => entry(paths.guide(g.slug), g.updated)),
    entry(paths.help()),
    entry(paths.contact()),
    entry(paths.about()),
    entry(paths.request()),
    entry(paths.resellers()),
    ...policies.filter((p) => p.reviewed).map((p) => entry(paths.policy(p.slug), p.updated)),
  ];
}
