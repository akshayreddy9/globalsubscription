import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ReviewForm } from "@/components/review-form";
import { PageHeader } from "@/components/ui";
import { readOrderByReviewToken, reviewsForOrder } from "@/lib/db/ops";
import { readProducts } from "@/lib/db/repo";

export const metadata: Metadata = { title: "Review your order", robots: { index: false, follow: false } };

export default function ReviewPage({ searchParams }: PageProps<"/review">) {
  return (
    <>
      <PageHeader eyebrow="Verified review" title="How did it go?" intro="This private link is for your delivered order only. Honest reviews — good or bad — help other buyers." />
      <div className="container-x max-w-2xl pt-10">
        <Suspense fallback={<div className="card h-64 animate-pulse" />}>
          <Form searchParams={searchParams} />
        </Suspense>
      </div>
    </>
  );
}

async function Form({ searchParams }: { searchParams: PageProps<"/review">["searchParams"] }) {
  const t = (await searchParams).t;
  const token = typeof t === "string" ? t : "";
  const order = await readOrderByReviewToken(token);
  if (!order)
    return (
      <div className="card p-8 text-center">
        <h2 className="text-xl font-extrabold">This link isn&apos;t valid</h2>
        <p className="mt-2 text-fg-2">Review links work once your order is delivered. If you think this is a mistake, message us with your order number.</p>
        <Link href="/contact" className="btn btn-primary mt-6">
          Contact us
        </Link>
      </div>
    );
  const [existing, rows] = await Promise.all([reviewsForOrder(order.id), readProducts({ includeInactive: true })]);
  const products = new Map(rows.map((r) => [r.product.slug, r.product]));
  const seen = new Set<string>();
  const items = order.lines
    .filter((l) => !seen.has(l.slug) && seen.add(l.slug))
    .map((l) => {
      const p = products.get(l.slug);
      const prev = existing.find((r) => r.productSlug === l.slug);
      return { slug: l.slug, title: l.title, planLabel: l.planLabel, art: p?.art ?? { from: "#333344", to: "#111118", ink: "#ffffff" }, brand: p?.brand ?? l.title, rating: prev?.rating ?? 0, body: prev?.body ?? "" };
    });
  return <ReviewForm token={token} items={items} defaultName={existing[0]?.name ?? order.customerName.split(" ")[0]} defaultCountry={existing[0]?.country ?? order.country ?? ""} />;
}
