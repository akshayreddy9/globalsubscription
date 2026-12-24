import type { Metadata } from "next";
import Link from "next/link";
import { Badge, PageTitle } from "@/components/admin/kit";
import { cryptoStatuses } from "@/lib/db/crypto";
import { orderStats, readOrders } from "@/lib/db/ops";
import { formatUsd } from "@/lib/money";
import { ORDER_STATUSES, isOrderStatus, statusInfo } from "@/lib/orders/pricing";
import { CRYPTO_REVIEW } from "@/lib/payments/crypto";

export const metadata: Metadata = { title: "Orders" };

export default async function OrdersPage({ searchParams }: PageProps<"/admin/orders">) {
  const sp = await searchParams;
  const status = typeof sp.status === "string" && isOrderStatus(sp.status) ? sp.status : undefined;
  const q = typeof sp.q === "string" ? sp.q.trim().slice(0, 80) : "";
  const [orders, stats] = await Promise.all([readOrders({ status, q: q || undefined }), orderStats()]);
  const crypto = await cryptoStatuses(orders.filter((o) => o.channel === "crypto").map((o) => o.id));
  const partPaid = (o: { id: string; status: string }) => (o.status === "new" || o.status === "awaiting_payment") && CRYPTO_REVIEW.includes(crypto[o.id] ?? "");
  const tab = (s?: string) => `/admin/orders${s || q ? `?${new URLSearchParams({ ...(s ? { status: s } : {}), ...(q ? { q } : {}) })}` : ""}`;

  return (
    <>
      <PageTitle title="Orders" description="Every order placed from the cart is saved here with its number, re-checked prices and the customer's details. Update the status as you go — customers see it on the tracking page." />

      <div className="mb-6 grid gap-3 sm:grid-cols-3">
        {[
          ["Waiting for you", String(stats.newCount), "new requests to confirm"],
          ["Awaiting payment", String(stats.awaiting), "payment link sent"],
          ["Paid, last 30 days", formatUsd(stats.paid30Cents), `${stats.orders30} paid or delivered orders`],
        ].map(([label, value, sub]) => (
          <div key={label} className="rounded-2xl border border-white/[0.07] bg-white/[0.02] p-4">
            <p className="text-xs font-semibold text-fg-3">{label}</p>
            <p className="mt-1 font-display text-2xl font-semibold tabular-nums">{value}</p>
            <p className="text-xs text-fg-3">{sub}</p>
          </div>
        ))}
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <nav aria-label="Filter by status" className="flex flex-wrap gap-1 rounded-xl border border-white/10 bg-black/30 p-1 text-[13px] font-semibold">
          {[undefined, ...ORDER_STATUSES].map((s) => (
            <Link key={s ?? "all"} href={tab(s)} aria-current={status === s ? "page" : undefined} className={`rounded-lg px-3 py-1.5 transition ${status === s ? "bg-white/10 text-fg" : "text-fg-3 hover:text-fg"}`}>
              {s ? statusInfo[s].label : "All"}
            </Link>
          ))}
        </nav>
        <form className="min-w-56 flex-1" action="/admin/orders">
          {status && <input type="hidden" name="status" value={status} />}
          <input name="q" defaultValue={q} placeholder="Search number, name, email or phone…" aria-label="Search orders" className="w-full rounded-xl border border-white/10 bg-black/30 px-3.5 py-2.5 text-sm focus:border-lime/70 focus:outline-none" />
        </form>
      </div>

      {orders.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-white/10 px-4 py-16 text-center">
          <p className="font-semibold">{q || status ? "No orders match." : "No orders yet"}</p>
          <p className="mt-1 text-sm text-fg-3">{q || status ? "Try another filter." : "Orders appear here the moment a customer sends their cart."}</p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-white/[0.07]">
          <table className="w-full text-sm">
            <thead className="bg-white/[0.03] text-left text-xs text-fg-3">
              <tr>
                <th className="px-4 py-3 font-semibold">Order</th>
                <th className="px-4 py-3 font-semibold">Customer</th>
                <th className="hidden px-4 py-3 font-semibold md:table-cell">Items</th>
                <th className="px-4 py-3 text-right font-semibold">Total</th>
                <th className="px-4 py-3 font-semibold">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.05]">
              {orders.map((o) => (
                <tr key={o.id} className="group relative transition hover:bg-white/[0.03]">
                  <td className="px-4 py-3">
                    <Link href={`/admin/orders/${o.id}`} className="font-mono font-semibold after:absolute after:inset-0 group-hover:text-lime">
                      {o.id}
                    </Link>
                    <p className="text-xs text-fg-3">{new Date(o.createdAt).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })}</p>
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-semibold">{o.customerName}</p>
                    <p className="text-xs text-fg-3">
                      {o.customerEmail} · via {o.channel}
                    </p>
                  </td>
                  <td className="hidden max-w-xs truncate px-4 py-3 text-fg-2 md:table-cell">{o.lines.map((l) => `${l.title} (${l.planLabel})`).join(", ")}</td>
                  <td className="px-4 py-3 text-right font-mono">{formatUsd(o.totalCents)}</td>
                  <td className="px-4 py-3">
                    <Badge tone={statusInfo[o.status].tone}>{statusInfo[o.status].label}</Badge>
                    {partPaid(o) && (
                      <span className="mt-1 block">
                        <Badge tone="warn">Check payment</Badge>
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
