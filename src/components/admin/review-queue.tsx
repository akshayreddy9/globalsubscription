"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { deleteReviewAction, moderateReviewAction } from "@/lib/admin/actions";
import { dateTimeIn } from "@/lib/admin/time";
import type { Review } from "@/lib/db/ops";
import { Badge } from "./kit";

export function ReviewQueue({ reviews, titles, timeZone }: { reviews: Review[]; titles: Record<string, string>; timeZone: string }) {
  return (
    <ul className="grid gap-3">
      {reviews.map((r) => (
        <ReviewRow key={r.id} review={r} title={titles[r.productSlug] ?? r.productSlug} timeZone={timeZone} />
      ))}
    </ul>
  );
}

function ReviewRow({ review: r, title, timeZone }: { review: Review; title: string; timeZone: string }) {
  const [reply, setReply] = useState(r.reply ?? "");
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const act = (fn: () => Promise<unknown>) => start(async () => void (await fn()));
  const tone = r.status === "approved" ? "good" : r.status === "rejected" ? "bad" : "warn";

  return (
    <li className={`rounded-2xl border bg-white/[0.02] p-4 transition sm:p-5 ${r.status === "pending" ? "border-coral/30" : "border-white/[0.07]"} ${pending ? "opacity-60" : ""}`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-rating" aria-label={`${r.rating} stars`}>
              {"★".repeat(r.rating)}
              <span className="text-white/15">{"★".repeat(5 - r.rating)}</span>
            </span>
            <Badge tone={tone}>{r.status === "pending" ? "Waiting" : r.status === "approved" ? "Published" : "Hidden"}</Badge>
          </div>
          <p className="mt-1 text-sm">
            <span className="font-semibold">{r.name}</span>
            {r.country && <span className="text-fg-3"> · {r.country}</span>} <span className="text-fg-3">on</span> <span className="font-semibold">{title}</span>
          </p>
          <p className="text-xs text-fg-3">
            {dateTimeIn(r.createdAt, timeZone)} · order{" "}
            <Link href={`/admin/orders/${r.orderId}`} className="font-mono hover:text-lime">
              {r.orderId}
            </Link>
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {r.status !== "approved" && (
            <button type="button" onClick={() => act(() => moderateReviewAction(r.id, { status: "approved" }))} className="rounded-full bg-good/15 px-3.5 py-1.5 text-xs font-bold text-good hover:bg-good/25">
              Publish
            </button>
          )}
          {r.status !== "rejected" && (
            <button type="button" onClick={() => act(() => moderateReviewAction(r.id, { status: "rejected" }))} className="rounded-full bg-white/[0.06] px-3.5 py-1.5 text-xs font-semibold text-fg-2 hover:bg-white/10">
              Hide
            </button>
          )}
          <button type="button" onClick={() => setOpen((o) => !o)} className="rounded-full bg-white/[0.06] px-3.5 py-1.5 text-xs font-semibold text-fg-2 hover:bg-white/10">
            {r.reply ? "Edit reply" : "Reply"}
          </button>
          <button
            type="button"
            onClick={() => {
              if (confirm("Delete this review permanently?")) act(() => deleteReviewAction(r.id));
            }}
            className="rounded-full px-3 py-1.5 text-xs text-fg-3 hover:text-bad"
          >
            Delete
          </button>
        </div>
      </div>
      <p className="mt-3 text-sm leading-relaxed whitespace-pre-line text-fg-2">{r.body}</p>
      {r.reply && !open && <p className="mt-3 rounded-xl border-l-2 border-lime bg-black/20 px-3 py-2 text-sm text-fg-2">Your reply: {r.reply}</p>}
      {open && (
        <div className="mt-3 grid gap-2">
          <textarea rows={3} value={reply} maxLength={1000} onChange={(e) => setReply(e.target.value)} placeholder="Public reply shown under the review" className="w-full rounded-xl border border-white/10 bg-black/30 px-3.5 py-2.5 text-sm focus:border-lime/70 focus:outline-none" />
          <div className="flex gap-2">
            <button type="button" onClick={() => act(async () => { await moderateReviewAction(r.id, { reply }); setOpen(false); })} className="btn btn-primary h-9 px-4 text-xs">
              Save reply
            </button>
            <button type="button" onClick={() => setOpen(false)} className="rounded-full px-3 text-xs text-fg-3 hover:text-fg">
              Cancel
            </button>
          </div>
        </div>
      )}
    </li>
  );
}
