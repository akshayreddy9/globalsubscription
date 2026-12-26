"use client";

import { useState, useTransition } from "react";
import { deleteRedirectAction, saveRedirectAction, type ActionResult } from "@/lib/admin/actions";
import { Card } from "./kit";

const inputCls = "w-full rounded-xl border border-white/10 bg-black/30 px-3.5 py-2.5 font-mono text-sm focus:border-lime/70 focus:outline-none";

export function RedirectsManager({ redirects, pages, products }: { redirects: Record<string, string>; pages: { from: string; to: string }[]; products: { slug: string; title: string }[] }) {
  const [from, setFrom] = useState("");
  const [to, setTo] = useState(products[0]?.slug ?? "");
  const [result, setResult] = useState<ActionResult | null>(null);
  const [pending, start] = useTransition();
  const entries = Object.entries(redirects);
  const errors = result && !result.ok ? result.errors : {};

  return (
    <div className="grid gap-6">
      <Card title="Add a redirect" description="Renaming a product adds one automatically. Add your own for old links you've shared elsewhere.">
        <form
          className="grid gap-3 sm:grid-cols-[1fr_auto_1fr_auto] sm:items-start"
          onSubmit={(e) => {
            e.preventDefault();
            start(async () => {
              const r = await saveRedirectAction(from.trim(), to);
              setResult(r);
              if (r.ok) setFrom("");
            });
          }}
        >
          <div className="grid gap-1">
            <div className="flex items-center overflow-hidden rounded-xl border border-white/10 bg-black/30 focus-within:border-lime/70">
              <span className="pl-3.5 text-sm text-fg-3">/product/</span>
              <input value={from} onChange={(e) => setFrom(e.target.value.toLowerCase())} placeholder="old-name" aria-label="Old address" className="w-full bg-transparent py-2.5 pr-3 font-mono text-sm focus:outline-none" />
            </div>
            {errors.from && <p className="text-xs text-bad">{errors.from}</p>}
          </div>
          <span className="hidden pt-2.5 text-fg-3 sm:block">→</span>
          <div className="grid gap-1">
            <select value={to} onChange={(e) => setTo(e.target.value)} aria-label="Redirect to" className={inputCls}>
              {products.map((p) => (
                <option key={p.slug} value={p.slug}>
                  {p.title} (/product/{p.slug})
                </option>
              ))}
            </select>
            {errors.to && <p className="text-xs text-bad">{errors.to}</p>}
          </div>
          <button disabled={pending || !from} className="btn btn-primary">
            {pending ? "Adding…" : "Add"}
          </button>
        </form>
        {result?.ok && <p className="text-sm text-good">{result.message}</p>}
      </Card>

      <Card title={`Active redirects (${entries.length})`} description="Visitors and search engines are sent permanently (308) to the new address.">
        {entries.length === 0 ? (
          <p className="rounded-xl border border-dashed border-white/10 px-4 py-8 text-center text-sm text-fg-3">No redirects yet.</p>
        ) : (
          <ul className="divide-y divide-white/[0.06] overflow-hidden rounded-xl border border-white/[0.06]">
            {entries.map(([f, t]) => (
              <li key={f} className="flex flex-wrap items-center gap-3 bg-black/20 px-4 py-3 font-mono text-[13px]">
                <span className="text-fg-3 line-through decoration-fg-3/40">/product/{f}</span>
                <span className="text-fg-3">→</span>
                <span className="flex-1 text-fg">/product/{t}</span>
                <button type="button" onClick={() => start(async () => setResult(await deleteRedirectAction(f)))} className="rounded-full px-3 py-1 font-sans text-xs font-semibold text-fg-3 hover:bg-bad/10 hover:text-bad">
                  Remove
                </button>
              </li>
            ))}
          </ul>
        )}
      </Card>

      {pages.length > 0 && (
        <Card title={`Categories and policies (${pages.length})`} description="Added automatically when you rename a category or a policy.">
          <ul className="divide-y divide-white/[0.06] overflow-hidden rounded-xl border border-white/[0.06]">
            {pages.map((p) => (
              <li key={p.from} className="flex flex-wrap items-center gap-3 bg-black/20 px-4 py-3 font-mono text-[13px]">
                <span className="text-fg-3 line-through decoration-fg-3/40">{p.from}</span>
                <span className="text-fg-3">→</span>
                <span className="flex-1 text-fg">{p.to}</span>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}
