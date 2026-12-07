import { notFound } from "next/navigation";
import { cheapestPlan, getCategory, getProduct, listProducts } from "@/lib/catalog";
import { getSettings } from "@/lib/data";
import { formatUsd } from "@/lib/money";
import { OG_SIZE, renderOg } from "@/lib/og";

export const size = OG_SIZE;
export const contentType = "image/png";
export const alt = "Product share image";

export async function generateStaticParams() {
  return (await listProducts()).map((p) => ({ slug: p.slug }));
}

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const product = await getProduct((await params).slug);
  if (!product) notFound();
  const category = await getCategory(product.category);
  const plan = cheapestPlan(product);
  return renderOg({
    storeName: (await getSettings()).name,
    eyebrow: category?.name ?? "Premium",
    title: product.title,
    subtitle: product.tagline.length > 110 ? `${product.tagline.slice(0, 107)}…` : product.tagline,
    price: `From ${formatUsd(plan.priceCents)}`,
    ...product.art,
  });
}
