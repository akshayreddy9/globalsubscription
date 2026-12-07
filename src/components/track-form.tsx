"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useActionState } from "react";
import { formatUsd } from "@/lib/money";
import { isOrderStatus, statusInfo, type OrderStatus } from "@/lib/orders/pricing";
import { trackOrderAction, type TrackResult } from "@/lib/store-actions";
import { Icon } from "./ui";

const FLOW: OrderStatus[] = ["new", "awaiting_payment", "paid", "delivered"];

export function TrackForm() {
  const params = useSearchParams();
  const [state, action, pending] = useActionState<TrackResult | null, FormData>(trackOrderAction, null);
  const order = state?.ok ? state.order : null;

  return (
    <div className="space-y-6">
      <form action={action} className="card grid gap-4 p-6 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
        <div>
          <label htmlFor="t-order" className="text-sm font-semibold">
            Order number
          </label>
          <input id="t-order" name="order" required defaultValue={params.get("order") ?? ""} placeholder="NK-7Q4K2" autoComplete="off" className="field mt-2 font-mono uppercase" />
        </div>
        <div>
          <label htmlFor="t-email" className="text-sm font-semibold">
            Email used for the order
          </label>
          <input id="t-email" name="email" type="email" required autoComplete="email" className="field mt-2" />
        </div>
        <button disabled={pending} className="btn btn-primary h-11">
          {pending ? "Checking…" : "Check status"}
        </button>
        {state && !state.ok && (
          <p role="alert" className="text-sm text-bad sm:col-span-3">
            {state.error}
          </p>
        )}
      </form>

      {order && <OrderStatusCard order={order} />}
    </div>
  );
}

function OrderStatusCard({ order }: { order: Extract<TrackResult, { ok: true }>["order"] }) {
  const status = isOrderStatus(order.status) ? order.status : "new";
  const info = statusInfo[status];
  const stopped = status === "cancelled" || status === "refunded";
  const step = FLOW.indexOf(status);
  const date = (iso: string) => new Date(iso).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });

  return (
    <section aria-live="polite" className="card overflow-hidden" style={{ animation: "rise .35s ease-out" }}>
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-edge p-6">
        <div>
          <p className="font-mono text-sm text-fg-3">{order.id}</p>
          <h2 className={`mt-1 text-2xl font-semibold ${stopped ? "text-bad" : status === "delivered" ? "text-good" : ""}`}>{info.label}</h2>
          <p className="mt-1 text-sm text-fg-2">{info.detail}</p>
        </div>
        <p className="text-right text-xs text-fg-3">
          Placed {date(order.createdAt)}
          <br />
          Updated {date(order.updatedAt)}
        </p>
      </div>

      {!stopped && (
        <ol className="grid grid-cols-4 gap-2 px-6 pt-6">
          {FLOW.map((s, i) => (
            <li key={s} className="grid gap-2">
              <span className={`h-1.5 rounded-full ${i <= step ? "bg-lime" : "bg-edge"}`} />
              <span className={`text-[11px] font-semibold sm:text-xs ${i <= step ? "text-fg" : "text-fg-3"}`}>{statusInfo[s].label}</span>
            </li>
          ))}
        </ol>
      )}

      <ul className="divide-y divide-edge px-6 py-4">
        {order.lines.map((l) => (
          <li key={l.planId} className="flex justify-between gap-4 py-2.5 text-sm">
            <span>
              <Link href={`/product/${l.slug}`} className="font-semibold hover:text-lime">
                {l.title}
              </Link>{" "}
              <span className="text-fg-2">
                · {l.planLabel}
                {l.qty > 1 ? ` × ${l.qty}` : ""}
              </span>
            </span>
            <span className="font-mono">{formatUsd(l.totalCents)}</span>
          </li>
        ))}
        {order.discountCents > 0 && (
          <li className="flex justify-between py-2.5 text-sm text-good">
            <span>Discount</span>
            <span className="font-mono">−{formatUsd(order.discountCents)}</span>
          </li>
        )}
        <li className="flex justify-between py-2.5 font-semibold">
          <span>Total</span>
          <span className="font-mono">{formatUsd(order.totalCents)} USD</span>
        </li>
      </ul>

      {status === "delivered" && order.reviewToken && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-edge bg-lime/[0.06] p-6">
          <p className="flex items-center gap-2 text-sm">
            <Icon name="sparkle" className="size-5 text-lime" /> How did it go? Your review helps other buyers.
          </p>
          <Link href={`/review?t=${order.reviewToken}`} className="btn btn-primary">
            Write a review
          </Link>
        </div>
      )}
    </section>
  );
}
