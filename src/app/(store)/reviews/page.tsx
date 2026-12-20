import type { Metadata } from "next";
import Link from "next/link";
import { RatingSummary, ReviewList } from "@/components/reviews";
import { Icon, PageHeader } from "@/components/ui";
import { listProducts } from "@/lib/catalog";
import { getSettings, listApprovedReviews, summarise } from "@/lib/data";
import { paths } from "@/lib/seo";

const INDEX_FROM = 3;

export async function generateMetadata(): Promise<Metadata> {
  const reviews = await listApprovedReviews();
  // Kept out of search results until there are enough real reviews to be useful.
  return { title: "Customer reviews", description: "Verified reviews from customers with a delivered order.", robots: { index: reviews.length >= INDEX_FROM, follow: true }, alternates: { canonical: paths.reviews() } };
}

export default async function ReviewsPage() {
  const [settings, reviews, products] = await Promise.all([getSettings(), listApprovedReviews(), listProducts()]);
  const titles = Object.fromEntries(products.map((p) => [p.slug, p.title]));
  const summary = summarise(reviews);
  return (
    <>
      <PageHeader eyebrow="Reviews" title="Real reviews only" intro="Every review here comes from a customer whose order was delivered. We publish good and bad ones — no copied ratings, no five-stars from nowhere." />
      <div className="container-x pt-10">
        {reviews.length > 0 ? (
          <div className="grid gap-8 lg:grid-cols-[1fr_340px]">
            <div>
              <div className="mb-5">
                <RatingSummary summary={summary} />
              </div>
              <ReviewList reviews={reviews} productTitles={titles} />
            </div>
            <Aside reviewsUrl={settings.reviewsUrl} />
          </div>
        ) : (
          <div className="grid gap-6 md:grid-cols-2">
            <div className="card p-8">
              <Icon name="sparkle" className="size-8 text-lime" />
              <h2 className="mt-4 text-xl font-extrabold">Reviews are coming</h2>
              <p className="mt-2 leading-relaxed text-fg-2">Every customer gets a private review link once their order is delivered. Their reviews will appear here and on each product page.</p>
            </div>
            <Aside reviewsUrl={settings.reviewsUrl} />
          </div>
        )}
      </div>
    </>
  );
}

function Aside({ reviewsUrl }: { reviewsUrl: string }) {
  return (
    <div className="card self-start p-8">
      <Icon name="chat" className="size-8 text-lime" />
      <h2 className="mt-4 text-xl font-extrabold">Bought from us?</h2>
      <p className="mt-2 leading-relaxed text-fg-2">Use the review link from your order (it&apos;s also on the order tracking page once delivered), or just tell us how it went.</p>
      <div className="mt-5 flex flex-wrap gap-3">
        <Link href={paths.track()} className="btn btn-primary">
          Find my order
        </Link>
        <Link href={paths.contact()} className="btn btn-ghost">
          Share feedback
        </Link>
        {reviewsUrl && (
          <a href={reviewsUrl} target="_blank" rel="noopener noreferrer" className="btn btn-ghost">
            Review us publicly
          </a>
        )}
      </div>
    </div>
  );
}
