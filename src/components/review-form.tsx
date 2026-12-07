"use client";

import { useState, useTransition } from "react";
import { submitReviewAction } from "@/lib/store-actions";
import { Icon, ProductArt } from "./ui";
import type { Product } from "@/lib/catalog/types";

type Item = { slug: string; title: string; planLabel: string; art: Product["art"]; brand: string; rating: number; body: string };

export function ReviewForm({ token, items, defaultName, defaultCountry }: { token: string; items: Item[]; defaultName: string; defaultCountry: string }) {
  const [name, setName] = useState(defaultName);
  const [country, setCountry] = useState(defaultCountry);
  const [rows, setRows] = useState(items);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [pending, start] = useTransition();

  if (done)
    return (
      <div className="card p-8 text-center">
        <span className="mx-auto grid size-14 place-items-center rounded-full bg-lime text-lime-ink">
          <Icon name="check" className="size-7" />
        </span>
        <h2 className="mt-5 text-xl font-semibold">Thank you!</h2>
        <p className="mt-2 text-fg-2">Your review will appear once our team has checked it (usually within a day). We publish good and bad reviews alike.</p>
      </div>
    );

  const update = (i: number, patch: Partial<Item>) => setRows((r) => r.map((x, k) => (k === i ? { ...x, ...patch } : x)));

  return (
    <form
      className="space-y-5"
      onSubmit={(e) => {
        e.preventDefault();
        setError(null);
        const reviews = rows.filter((r) => r.rating > 0 || r.body.trim()).map((r) => ({ productSlug: r.slug, rating: r.rating, body: r.body }));
        if (!reviews.length) return setError("Rate at least one product.");
        start(async () => {
          const res = await submitReviewAction(token, { name, country, reviews });
          if (res.ok) setDone(true);
          else setError(res.error);
        });
      }}
    >
      {rows.map((r, i) => (
        <fieldset key={r.slug} className="card p-5">
          <legend className="sr-only">{r.title}</legend>
          <div className="flex items-center gap-4">
            <ProductArt product={r} size="mini" />
            <div>
              <p className="font-semibold">{r.title}</p>
              <p className="text-sm text-fg-3">{r.planLabel}</p>
            </div>
          </div>
          <div className="mt-4 flex gap-1" role="radiogroup" aria-label={`Rating for ${r.title}`}>
            {[1, 2, 3, 4, 5].map((n) => (
              <button key={n} type="button" role="radio" aria-checked={r.rating === n} aria-label={`${n} star${n > 1 ? "s" : ""}`} onClick={() => update(i, { rating: n })} className={`rounded-lg p-1 transition hover:scale-110 ${n <= r.rating ? "text-[#ffc94a]" : "text-edge-2"}`}>
                <svg viewBox="0 0 20 20" className="size-8" fill="currentColor" aria-hidden>
                  <path d="m10 1.6 2.6 5.3 5.8.8-4.2 4.1 1 5.8L10 14.9l-5.2 2.7 1-5.8L1.6 7.7l5.8-.8L10 1.6Z" />
                </svg>
              </button>
            ))}
          </div>
          <label htmlFor={`rv-${r.slug}`} className="mt-4 block text-sm font-semibold">
            Your review
          </label>
          <textarea id={`rv-${r.slug}`} rows={4} maxLength={1500} value={r.body} onChange={(e) => update(i, { body: e.target.value })} placeholder="How was delivery? Did it work on your account? Anything others should know?" className="field mt-2 h-auto py-3" />
        </fieldset>
      ))}
      <div className="card grid gap-4 p-5 sm:grid-cols-2">
        <div>
          <label htmlFor="rv-name" className="text-sm font-semibold">
            Name to show
          </label>
          <input id="rv-name" value={name} onChange={(e) => setName(e.target.value)} required maxLength={40} className="field mt-2" />
          <p className="mt-1 text-xs text-fg-3">A first name is fine.</p>
        </div>
        <div>
          <label htmlFor="rv-country" className="text-sm font-semibold">
            Country (optional)
          </label>
          <input id="rv-country" value={country} onChange={(e) => setCountry(e.target.value)} maxLength={40} className="field mt-2" />
        </div>
      </div>
      {error && (
        <p role="alert" className="rounded-xl bg-bad/10 p-3 text-sm text-bad">
          {error}
        </p>
      )}
      <button disabled={pending} className="btn btn-primary h-12 w-full">
        {pending ? "Sending…" : "Publish my review"}
      </button>
    </form>
  );
}
