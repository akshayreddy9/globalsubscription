import type { Metadata } from "next";
import Link from "next/link";
import { Icon, PageHeader } from "@/components/ui";
import { getSettings } from "@/lib/data";
import { paths } from "@/lib/seo";

// Thin until real reviews exist, so kept out of the index.
export const metadata: Metadata = {
  title: "Customer reviews",
  robots: { index: false, follow: true },
};

export default async function ReviewsPage() {
  const settings = await getSettings();
  return (
    <>
      <PageHeader eyebrow="Reviews" title="Real reviews only" intro="We only publish reviews from customers with a confirmed order. No copied ratings, no five-stars from nowhere." />
      <div className="container-x grid gap-6 pt-10 md:grid-cols-2">
        <div className="card p-8">
          <Icon name="sparkle" className="size-8 text-lime" />
          <h2 className="mt-4 text-xl font-semibold">Reviews are coming</h2>
          <p className="mt-2 leading-relaxed text-fg-2">We&apos;ll invite every customer to review their order after delivery. Their reviews will appear here and on each product page.</p>
        </div>
        <div className="card p-8">
          <Icon name="chat" className="size-8 text-lime" />
          <h2 className="mt-4 text-xl font-semibold">Bought from us?</h2>
          <p className="mt-2 leading-relaxed text-fg-2">Tell us how it went — good or bad. We read every message.</p>
          <div className="mt-5 flex flex-wrap gap-3">
            <Link href={paths.contact()} className="btn btn-primary">
              Share feedback
            </Link>
            {settings.reviewsUrl && (
              <a href={settings.reviewsUrl} target="_blank" rel="noopener noreferrer" className="btn btn-ghost">
                Review us publicly
              </a>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
