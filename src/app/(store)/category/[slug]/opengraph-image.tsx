import { notFound } from "next/navigation";
import { getCategory, listCategories, listProducts } from "@/lib/catalog";
import { getSettings } from "@/lib/data";
import { OG_SIZE, renderOg } from "@/lib/og";

export const size = OG_SIZE;
export const contentType = "image/png";
export const alt = "Category share image";

export async function generateStaticParams() {
  return (await listCategories()).map((c) => ({ slug: c.slug }));
}

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const category = await getCategory((await params).slug);
  if (!category) notFound();
  const brands = (await listProducts()).filter((p) => p.category === category.slug).map((p) => p.brand);
  return renderOg({
    storeName: (await getSettings()).name,
    eyebrow: category.blurb,
    title: `${category.name} subscriptions`,
    subtitle: [...new Set(brands)].slice(0, 5).join(" · "),
    from: category.hue,
    to: "#11131a",
    ink: "#ffffff",
  });
}
