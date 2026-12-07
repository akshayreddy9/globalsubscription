"use client";

import { useState, useTransition } from "react";
import { deleteCouponAction, saveCouponAction, type ActionResult } from "@/lib/admin/actions";
import { formatUsd } from "@/lib/money";
import type { Coupon } from "@/lib/orders/pricing";
import { Badge, Card, Money, NumberInput, Select, Text, Toggle } from "./kit";

type Draft = Omit<Coupon, "uses">;
const blank: Draft = { code: "", kind: "percent", value: 10, active: true, minCents: 0, maxUses: null, expiresAt: null, note: null };

function describe(c: Pick<Coupon, "kind" | "value" | "minCents">) {
  return `${c.kind === "percent" ? `${c.value}% off` : `${formatUsd(c.value)} off`}${c.minCents ? ` orders over ${formatUsd(c.minCents)}` : ""}`;
}

export function CouponManager({ coupons }: { coupons: Coupon[] }) {
  const [editing, setEditing] = useState<{ draft: Draft; previous: string | null } | null>(null);
  const [result, setResult] = useState<ActionResult | null>(null);
  const [pending, start] = useTransition();
  const errors = result && !result.ok ? result.errors : {};
  const today = new Date().toISOString().slice(0, 10);

  const save = () =>
    editing &&
    start(async () => {
      const r = await saveCouponAction(editing.draft, editing.previous);
      setResult(r);
      if (r.ok) setEditing(null);
    });

  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setEditing((e) => e && { ...e, draft: { ...e.draft, [k]: v } });

  return (
    <div className="grid gap-6">
      {result?.ok && !editing && <p className="rounded-xl border border-good/30 bg-good/10 px-4 py-3 text-sm text-good">{result.message}</p>}

      {editing ? (
        <Card title={editing.previous ? `Edit ${editing.previous}` : "New coupon"} description="Only offer discounts you really give — no fake “was” prices.">
          <div className="grid gap-5 sm:grid-cols-2">
            <Text label="Code" mono value={editing.draft.code} max={24} error={errors.code} onChange={(v) => set("code", v.toUpperCase().replace(/[^A-Z0-9_-]/g, ""))} placeholder="WELCOME10" />
            <Select
              label="Type"
              value={editing.draft.kind}
              onChange={(v) => setEditing((e) => e && { ...e, draft: { ...e.draft, kind: v, value: v === "percent" ? 10 : 200 } })}
              options={[
                { value: "percent", label: "Percent off" },
                { value: "fixed", label: "Fixed amount off (USD)" },
              ]}
            />
          </div>
          <div className="grid gap-5 sm:grid-cols-3">
            {editing.draft.kind === "percent" ? (
              <NumberInput label="Discount" suffix="%" min={1} max={90} value={editing.draft.value} error={errors.value} onChange={(v) => set("value", v ?? 0)} />
            ) : (
              <Money key={`v-${editing.previous}`} label="Discount" value={editing.draft.value || undefined} error={errors.value} onChange={(c) => set("value", c ?? 0)} />
            )}
            <Money key={`m-${editing.previous}`} label="Minimum order (optional)" value={editing.draft.minCents || undefined} onChange={(c) => set("minCents", c ?? 0)} />
            <NumberInput label="Max uses (optional)" min={1} value={editing.draft.maxUses ?? undefined} onChange={(v) => set("maxUses", v ?? null)} hint="Empty = unlimited" />
          </div>
          <div className="grid gap-5 sm:grid-cols-[200px_1fr]">
            <Text label="Expires on (optional)" type="date" value={editing.draft.expiresAt ?? ""} onChange={(v) => set("expiresAt", v || null)} />
            <Text label="Internal note" value={editing.draft.note ?? ""} max={200} onChange={(v) => set("note", v || null)} placeholder="e.g. Instagram giveaway, December" />
          </div>
          <Toggle checked={editing.draft.active} onChange={(v) => set("active", v)} label="Active" description="Customers can use it at checkout" />
          {errors._ && <p className="text-sm text-bad">{errors._}</p>}
          <div className="flex gap-2">
            <button type="button" onClick={save} disabled={pending} className="btn btn-primary">
              {pending ? "Saving…" : "Save coupon"}
            </button>
            <button type="button" onClick={() => (setEditing(null), setResult(null))} className="btn btn-ghost">
              Cancel
            </button>
          </div>
        </Card>
      ) : (
        <button type="button" onClick={() => (setEditing({ draft: blank, previous: null }), setResult(null))} className="btn btn-primary justify-self-start">
          + New coupon
        </button>
      )}

      {coupons.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-white/10 px-4 py-14 text-center text-sm text-fg-3">No coupons yet. Customers enter codes in the cart; the discount is checked again on the server when the order is placed.</p>
      ) : (
        <ul className="grid gap-2.5 md:grid-cols-2">
          {coupons.map((c) => {
            const expired = Boolean(c.expiresAt && c.expiresAt < today);
            const usedUp = c.maxUses !== null && c.uses >= c.maxUses;
            return (
              <li key={c.code} className={`group rounded-2xl border bg-white/[0.02] p-4 ${c.active && !expired && !usedUp ? "border-lime/25" : "border-white/[0.07] opacity-75"}`}>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-mono text-lg font-bold tracking-wider">{c.code}</p>
                    <p className="text-sm text-fg-2">{describe(c)}</p>
                  </div>
                  {!c.active ? <Badge>Off</Badge> : expired ? <Badge tone="bad">Expired</Badge> : usedUp ? <Badge tone="warn">Used up</Badge> : <Badge tone="lime">Live</Badge>}
                </div>
                <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/[0.06]">{c.maxUses && <div className="h-full rounded-full bg-lime" style={{ width: `${Math.min(100, (c.uses / c.maxUses) * 100)}%` }} />}</div>
                <p className="mt-2 text-xs text-fg-3">
                  Used {c.uses}
                  {c.maxUses ? ` of ${c.maxUses}` : " times"}
                  {c.expiresAt && ` · until ${c.expiresAt}`}
                  {c.note && ` · ${c.note}`}
                </p>
                <div className="mt-3 flex gap-2">
                  <button type="button" onClick={() => (setEditing({ draft: { ...c }, previous: c.code }), setResult(null))} className="rounded-full bg-white/[0.06] px-3.5 py-1.5 text-xs font-semibold text-fg-2 hover:bg-white/10">
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (confirm(`Delete ${c.code}? Past orders keep their discount.`)) start(async () => setResult(await deleteCouponAction(c.code)));
                    }}
                    className="rounded-full px-3 py-1.5 text-xs text-fg-3 hover:text-bad"
                  >
                    Delete
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
