import type { Metadata } from "next";
import Link from "next/link";
import { PageTitle } from "@/components/admin/kit";
import { ReviewQueue } from "@/components/admin/review-queue";
import { readReviews, type ReviewStatus } from "@/lib/db/ops";
import { readProducts, readSettings } from "@/lib/db/repo";

export const metadata: Metadata = { title: "Reviews" };

const TABS: { key: ReviewStatus | "all"; label: string }[] = [
  { key: "pending", label: "Waiting" },
  { key: "approved", label: "Published" },
  { key: "rejected", label: "Hidden" },
  { key: "all", label: "All" },
];

export default async function ReviewsAdminPage({ searchParams }: PageProps<"/admin/reviews">) {
  const sp = await searchParams;
  const tab = TABS.find((t) => t.key === sp.status)?.key ?? "pending";
  const [reviews, rows, settings] = await Promise.all([readReviews(tab === "all" ? {} : { status: tab }), readProducts({ includeInactive: true }), readSettings()]);
  const titles = Object.fromEntries(rows.map((r) => [r.product.slug, r.product.title]));
  return (
    <>
      <PageTitle title="Reviews" description="Customers get a private review link when you mark their order Delivered. Publish honest reviews — including critical ones; hide only spam, abuse or personal data. Ratings show on Google only from published reviews." />
      <nav aria-label="Filter reviews" className="mb-5 flex w-fit gap-1 rounded-xl border border-white/10 bg-black/30 p-1 text-[13px] font-semibold">
        {TABS.map((t) => (
          <Link key={t.key} href={`/admin/reviews?status=${t.key}`} aria-current={tab === t.key ? "page" : undefined} className={`rounded-lg px-3 py-1.5 ${tab === t.key ? "bg-white/10 text-fg" : "text-fg-3 hover:text-fg"}`}>
            {t.label}
          </Link>
        ))}
      </nav>
      {reviews.length ? (
        <ReviewQueue reviews={reviews} titles={titles} timeZone={settings.supportHours.timeZone} />
      ) : (
        <p className="rounded-2xl border border-dashed border-white/10 px-4 py-16 text-center text-sm text-fg-3">{tab === "pending" ? "Nothing waiting. New reviews appear here first." : "No reviews here yet."}</p>
      )}
    </>
  );
}
