import type { PublicReview, ReviewSummary } from "@/lib/data";

/* Review display. Server-safe. Every review shown comes from a delivered order. */

export function Stars({ rating, className = "size-4" }: { rating: number; className?: string }) {
  return (
    <span className="inline-flex gap-0.5 text-[#ffc94a]" role="img" aria-label={`${rating} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <svg key={i} viewBox="0 0 20 20" className={`${className} ${i <= Math.round(rating) ? "" : "opacity-25"}`} fill="currentColor" aria-hidden>
          <path d="m10 1.6 2.6 5.3 5.8.8-4.2 4.1 1 5.8L10 14.9l-5.2 2.7 1-5.8L1.6 7.7l5.8-.8L10 1.6Z" />
        </svg>
      ))}
    </span>
  );
}

export function RatingSummary({ summary, href }: { summary: ReviewSummary; href?: string }) {
  if (!summary.count) return null;
  const content = (
    <>
      <Stars rating={summary.average} />
      <span className="font-semibold text-fg">{summary.average.toFixed(1)}</span>
      <span>
        · {summary.count} verified review{summary.count === 1 ? "" : "s"}
      </span>
    </>
  );
  return href ? (
    <a href={href} className="inline-flex items-center gap-1.5 text-sm text-fg-2 hover:text-fg">
      {content}
    </a>
  ) : (
    <span className="inline-flex items-center gap-1.5 text-sm text-fg-2">{content}</span>
  );
}

export function ReviewList({ reviews, productTitles }: { reviews: PublicReview[]; productTitles?: Record<string, string> }) {
  return (
    <ul className="grid gap-4">
      {reviews.map((r) => (
        <li key={r.id} className="card p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-3">
              <span className="grid size-9 place-items-center rounded-full bg-panel-2 font-display text-sm font-semibold text-lime">{r.name.slice(0, 1).toUpperCase()}</span>
              <div>
                <p className="text-sm font-semibold">
                  {r.name}
                  {r.country && <span className="font-normal text-fg-3"> · {r.country}</span>}
                </p>
                <p className="text-xs text-good">✓ Verified purchase{productTitles?.[r.productSlug] ? ` · ${productTitles[r.productSlug]}` : ""}</p>
              </div>
            </div>
            <div className="text-right">
              <Stars rating={r.rating} />
              <p className="text-xs text-fg-3">{new Date(r.createdAt).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}</p>
            </div>
          </div>
          <p className="mt-3 leading-relaxed whitespace-pre-line text-fg-2">{r.body}</p>
          {r.reply && (
            <div className="mt-3 rounded-xl border-l-2 border-lime bg-panel-2 px-4 py-3 text-sm">
              <p className="text-xs font-semibold text-lime">Reply from the team</p>
              <p className="mt-1 text-fg-2">{r.reply}</p>
            </div>
          )}
        </li>
      ))}
    </ul>
  );
}
