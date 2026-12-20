"use client";

import { useActionState } from "react";
import { requestAction, type RequestResult } from "@/lib/store-actions";
import { Icon } from "./ui";

/** "Notify me when it's back" for out-of-stock plans. */
export function RestockForm({ slug, title }: { slug: string; title: string }) {
  const [state, action, pending] = useActionState<RequestResult, FormData>(requestAction, null);
  if (state?.ok)
    return (
      <p role="status" className="flex items-center gap-2 rounded-xl bg-good/10 p-3 text-sm text-good">
        <Icon name="check" className="size-4" /> Thanks — we&apos;ll message you when it&apos;s back.
      </p>
    );
  return (
    <form action={action} className="rounded-2xl border border-edge bg-panel-2 p-4">
      <p className="text-sm font-semibold">Out of stock right now</p>
      <p className="mt-0.5 text-xs text-fg-3">Leave an email or WhatsApp number and we&apos;ll tell you when they&apos;re back. No marketing.</p>
      <input type="hidden" name="kind" value="restock" />
      <input type="hidden" name="product" value={title} />
      <input type="hidden" name="productSlug" value={slug} />
      <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden className="hidden" />
      <div className="mt-3 flex gap-2">
        <input name="contact" required minLength={5} maxLength={120} aria-label="Email or WhatsApp number" placeholder="Email or WhatsApp" className="field h-10" />
        <button disabled={pending} className="btn btn-ghost h-10 shrink-0 px-4">
          {pending ? "…" : "Notify me"}
        </button>
      </div>
      {state && !state.ok && <p className="mt-2 text-xs text-bad">{state.error}</p>}
    </form>
  );
}

/** The /request page form: ask for a service we don't sell yet. */
export function WantedForm({ countries }: { countries: { code: string; name: string }[] }) {
  const [state, action, pending] = useActionState<RequestResult, FormData>(requestAction, null);
  if (state?.ok)
    return (
      <div className="card p-8 text-center">
        <span className="mx-auto grid size-14 place-items-center rounded-full bg-lime text-lime-ink">
          <Icon name="check" className="size-7" />
        </span>
        <h2 className="mt-5 text-xl font-extrabold">Request received</h2>
        <p className="mt-2 text-fg-2">Our team checks every request. If we can supply it legitimately, we&apos;ll message you with a price.</p>
      </div>
    );
  return (
    <form action={action} className="card grid gap-4 p-6 sm:p-8">
      <input type="hidden" name="kind" value="request" />
      <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden className="hidden" />
      <div>
        <label htmlFor="r-product" className="text-sm font-semibold">
          Which subscription or software?
        </label>
        <input id="r-product" name="product" required minLength={2} maxLength={120} placeholder="e.g. Canva Pro, ChatGPT Plus, Adobe Creative Cloud" className="field mt-2" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="r-contact" className="text-sm font-semibold">
            Email or WhatsApp
          </label>
          <input id="r-contact" name="contact" required minLength={5} maxLength={120} className="field mt-2" />
        </div>
        <div>
          <label htmlFor="r-country" className="text-sm font-semibold">
            Your country
          </label>
          <select id="r-country" name="country" className="field mt-2" defaultValue="">
            <option value="">Choose…</option>
            {countries.map((c) => (
              <option key={c.code} value={c.name}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
      </div>
      <div>
        <label htmlFor="r-note" className="text-sm font-semibold">
          Anything else? (plan length, number of devices…)
        </label>
        <textarea id="r-note" name="note" rows={3} maxLength={500} className="field mt-2 h-auto py-3" />
      </div>
      {state && !state.ok && (
        <p role="alert" className="text-sm text-bad">
          {state.error}
        </p>
      )}
      <button disabled={pending} className="btn btn-primary h-12">
        {pending ? "Sending…" : "Send request"}
      </button>
    </form>
  );
}
