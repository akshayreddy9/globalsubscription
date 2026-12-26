"use client";

import Link from "next/link";
import { useMemo, useOptimistic, useState, useTransition } from "react";
import { ProductArt } from "@/components/ui";
import { deleteProductAction, reorderAction, setPlanStockAction, setProductActiveAction } from "@/lib/admin/actions";
import type { Category, Product } from "@/lib/catalog/types";
import { formatUsd } from "@/lib/money";
import { Badge, Toggle } from "./kit";

type Row = { product: Product; active: boolean };
type Op = { kind: "active"; id: string; active: boolean } | { kind: "stock"; id: string; planId: string; inStock: boolean } | { kind: "order"; ids: string[] } | { kind: "delete"; id: string };

function apply(rows: Row[], op: Op): Row[] {
  switch (op.kind) {
    case "active":
      return rows.map((r) => (r.product.id === op.id ? { ...r, active: op.active } : r));
    case "stock":
      return rows.map((r) => (r.product.id === op.id ? { ...r, product: { ...r.product, plans: r.product.plans.map((p) => (p.id === op.planId ? { ...p, inStock: op.inStock } : p)) } } : r));
    case "order":
      return op.ids.map((id) => rows.find((r) => r.product.id === id)!).filter(Boolean);
    case "delete":
      return rows.filter((r) => r.product.id !== op.id);
  }
}

export function ProductTable({ rows, categories, waiting = {} }: { rows: Row[]; categories: Category[]; waiting?: Record<string, number> }) {
  const [optimistic, addOp] = useOptimistic(rows, apply);
  const [, startTransition] = useTransition();
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("all");
  const [status, setStatus] = useState<"all" | "live" | "hidden" | "out">("all");
  const [error, setError] = useState<string | null>(null);
  const catName = (slug: string) => categories.find((c) => c.slug === slug)?.name ?? slug;

  const filtering = q !== "" || cat !== "all" || status !== "all";
  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return optimistic.filter(
      (r) =>
        (!needle || `${r.product.title} ${r.product.brand} ${r.product.slug}`.toLowerCase().includes(needle)) &&
        (cat === "all" || r.product.category === cat) &&
        (status === "all" || (status === "live" ? r.active : status === "hidden" ? !r.active : r.product.plans.some((p) => !p.inStock))),
    );
  }, [optimistic, q, cat, status]);

  const run = (op: Op, action: () => Promise<{ ok: boolean }>) =>
    startTransition(async () => {
      addOp(op);
      setError(null);
      const r = await action();
      if (!r.ok) setError("That change didn't save. Refresh and try again.");
    });

  const move = (id: string, d: -1 | 1) => {
    const ids = optimistic.map((r) => r.product.id);
    const i = ids.indexOf(id);
    const j = i + d;
    if (j < 0 || j >= ids.length) return;
    [ids[i], ids[j]] = [ids[j], ids[i]];
    run({ kind: "order", ids }, () => reorderAction("products", ids));
  };

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-2.5">
        <div className="relative min-w-56 flex-1">
          <svg viewBox="0 0 24 24" className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-fg-3" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden>
            <path d="m20 20-4.2-4.2M17 10.5a6.5 6.5 0 1 1-13 0 6.5 6.5 0 0 1 13 0Z" />
          </svg>
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search products…" aria-label="Search products" className="w-full rounded-xl border border-white/10 bg-black/30 py-2.5 pr-3 pl-10 text-sm focus:border-lime/70 focus:outline-none" />
        </div>
        <select value={cat} onChange={(e) => setCat(e.target.value)} aria-label="Category" className="rounded-xl border border-white/10 bg-black/30 px-3 py-2.5 text-sm focus:outline-none">
          <option value="all">All categories</option>
          {categories.map((c) => (
            <option key={c.slug} value={c.slug}>
              {c.name}
            </option>
          ))}
        </select>
        <div className="flex rounded-xl border border-white/10 bg-black/30 p-1 text-[13px] font-semibold">
          {(["all", "live", "hidden", "out"] as const).map((s) => (
            <button key={s} type="button" onClick={() => setStatus(s)} className={`rounded-lg px-3 py-1.5 transition ${status === s ? "bg-white/10 text-fg" : "text-fg-3 hover:text-fg"}`}>
              {s === "out" ? "Out of stock" : s[0].toUpperCase() + s.slice(1)}
            </button>
          ))}
        </div>
      </div>

      {error && <p className="mb-3 rounded-xl border border-bad/30 bg-bad/10 px-3.5 py-2.5 text-sm text-bad">{error}</p>}

      <div className="grid gap-2.5">
        {shown.length === 0 && <p className="rounded-2xl border border-dashed border-white/10 px-4 py-14 text-center text-sm text-fg-3">No products match.</p>}
        {shown.map((r, i) => {
          const p = r.product;
          const prices = p.plans.map((x) => x.priceCents);
          return (
            <article key={p.id} className={`group flex flex-wrap items-center gap-4 rounded-2xl border bg-white/[0.02] p-3 pr-4 transition hover:border-white/15 hover:bg-white/[0.035] ${r.active ? "border-white/[0.07]" : "border-dashed border-white/10 opacity-70"}`}>
              {!filtering && (
                <div className="flex flex-col">
                  <button type="button" aria-label={`Move ${p.title} up`} disabled={i === 0} onClick={() => move(p.id, -1)} className="grid size-6 place-items-center rounded-md text-fg-3 hover:bg-white/10 hover:text-fg disabled:opacity-20">
                    ▲
                  </button>
                  <button type="button" aria-label={`Move ${p.title} down`} disabled={i === shown.length - 1} onClick={() => move(p.id, 1)} className="grid size-6 place-items-center rounded-md text-fg-3 hover:bg-white/10 hover:text-fg disabled:opacity-20">
                    ▼
                  </button>
                </div>
              )}
              <ProductArt product={p} size="mini" />
              <div className="min-w-48 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <Link href={`/admin/products/${p.id}`} className="font-bold hover:text-lime">
                    {p.title}
                  </Link>
                  {r.active ? <Badge tone="good">Live</Badge> : <Badge>Hidden</Badge>}
                  {p.featured && <Badge tone="lime">Featured</Badge>}
                  {p.badge && <Badge tone="warn">{p.badge}</Badge>}
                  {waiting[p.slug] ? (
                    <Link href="/admin/requests">
                      <Badge tone="bad">{waiting[p.slug]} waiting for restock</Badge>
                    </Link>
                  ) : null}
                </div>
                <p className="mt-0.5 text-xs text-fg-3">
                  {catName(p.category)} · {formatUsd(Math.min(...prices))}
                  {prices.length > 1 && ` – ${formatUsd(Math.max(...prices))}`} · /product/{p.slug}
                </p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {p.plans.map((plan) => (
                    <button
                      key={plan.id}
                      type="button"
                      onClick={() => run({ kind: "stock", id: p.id, planId: plan.id, inStock: !plan.inStock }, () => setPlanStockAction(p.id, plan.id, !plan.inStock))}
                      title={plan.inStock ? "In stock — click to mark out of stock" : "Out of stock — click to restock"}
                      className={`rounded-full px-2.5 py-1 text-[11px] font-bold ring-1 ring-inset transition ${plan.inStock ? "bg-good/10 text-good ring-good/20 hover:bg-good/20" : "bg-coral/10 text-coral line-through ring-coral/25 hover:bg-coral/20"}`}
                    >
                      {plan.label} · {formatUsd(plan.priceCents)}
                    </button>
                  ))}
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Toggle size="sm" name={`${p.title} is live on the store`} checked={r.active} onChange={(v) => run({ kind: "active", id: p.id, active: v }, () => setProductActiveAction(p.id, v))} />
                <Link href={`/admin/products/${p.id}`} className="rounded-full bg-white/[0.06] px-3.5 py-1.5 text-xs font-semibold text-fg-2 transition hover:bg-white/10 hover:text-fg">
                  Edit
                </Link>
                <Link href={`/product/${p.slug}`} target="_blank" aria-label={`View ${p.title} on the store`} className="rounded-full px-2 py-1.5 text-xs text-fg-3 hover:text-fg">
                  ↗
                </Link>
                <button
                  type="button"
                  onClick={() => {
                    if (confirm(`Delete "${p.title}"? This can't be undone. Hide it instead if you might sell it again.`)) run({ kind: "delete", id: p.id }, () => deleteProductAction(p.id));
                  }}
                  className="rounded-full px-2 py-1.5 text-xs text-fg-3 opacity-0 transition group-hover:opacity-100 hover:text-bad focus:opacity-100"
                >
                  Delete
                </button>
              </div>
            </article>
          );
        })}
      </div>
      {filtering && <p className="mt-3 text-xs text-fg-3">Clear filters to reorder products.</p>}
    </div>
  );
}
