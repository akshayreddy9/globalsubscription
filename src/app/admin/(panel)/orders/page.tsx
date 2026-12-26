import type { Metadata } from "next";
import Link from "next/link";
import { Badge, PageTitle } from "@/components/admin/kit";
import { cryptoStatuses } from "@/lib/db/crypto";
import { dateTimeIn } from "@/lib/admin/time";
import { countOrders, orderStats, readOrders } from "@/lib/db/ops";
import { readSettings } from "@/lib/db/repo";
import { formatUsd } from "@/lib/money";
import { ORDER_STATUSES, isOrderStatus, statusInfo, type OrderStatus } from "@/lib/orders/pricing";
import { needsPaymentCheck } from "@/lib/payments/crypto";

export const metadata: Metadata = { title: "Orders" };

/** Orders shown on one page. */
const PER_PAGE = 50;

export default async function OrdersPage({ searchParams }: PageProps<"/admin/orders">) {
  const sp = await searchParams;
  const status = typeof sp.status === "string" && isOrderStatus(sp.status) ? sp.status : undefined;
  const q = typeof sp.q === "string" ? sp.q.trim().slice(0, 80) : "";
  const filter = { status, q: q || undefined };
  const [total, stats, settings] = await Promise.all([countOrders(filter), orderStats(), readSettings()]);
  const pages = Math.max(1, Math.ceil(total / PER_PAGE));
  const page = Math.min(pages, typeof sp.page === "string" && /^\d{1,6}$/.test(sp.page) ? Math.max(1, Number(sp.page)) : 1);
  const orders = await readOrders({ ...filter, limit: PER_PAGE, offset: (page - 1) * PER_PAGE });
  const crypto = await cryptoStatuses(orders.filter((o) => o.channel === "crypto").map((o) => o.id));
  const tab = (s?: string, n = 1) => {
    const query = new URLSearchParams({ ...(s ? { status: s } : {}), ...(q ? { q } : {}), ...(n > 1 ? { page: String(n) } : {}) }).toString();
    return `/admin/orders${query ? `?${query}` : ""}`;
  };
  const waiting = [stats.toDeliver ? `${stats.toDeliver} paid, to deliver` : "", stats.toCheck ? `${stats.toCheck} payment${stats.toCheck === 1 ? "" : "s"} to check` : ""].filter(Boolean).join(" · ");

  return (
    <>
      <PageTitle title="Orders" description="Every order placed from the cart is saved here with its number, re-checked prices and the customer's details. Update the status as you go — customers see it on the tracking page." />

      <div className="mb-6 grid gap-3 sm:grid-cols-3">
        {[
          ["Waiting for you", String(stats.toDeliver + stats.toCheck), waiting || "nothing to deliver or check"],
          ["Waiting for the customer", String(stats.newCount + stats.awaiting - stats.toCheck), "not paid yet"],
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
          <input name="q" defaultValue={q} placeholder="Search number, name, email, phone, product or account…" aria-label="Search orders" className="w-full rounded-xl border border-white/10 bg-black/30 px-3.5 py-2.5 text-sm focus:border-lime/70 focus:outline-none" />
        </form>
      </div>

      {orders.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-white/10 px-4 py-16 text-center">
          <p className="font-semibold">{q || status ? "No orders match." : "No orders yet"}</p>
          <p className="mt-1 text-sm text-fg-3">{q || status ? "Try another filter." : "Orders appear here the moment a customer sends their cart."}</p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-white/[0.07]">
          <table className="w-full text-sm">
            <thead className="bg-white/[0.03] text-left text-xs text-fg-3">
              <tr>
                <th className="px-4 py-3 font-semibold">Order</th>
                <th className="px-4 py-3 font-semibold">Customer</th>
                <th className="hidden px-4 py-3 font-semibold md:table-cell">Items</th>
                <th className="px-4 py-3 text-right font-semibold">Total</th>
                <th className="hidden px-4 py-3 font-semibold sm:table-cell">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.05]">
              {orders.map((o) => (
                <tr key={o.id} className="group relative transition hover:bg-white/[0.03]">
                  <td className="px-4 py-3">
                    <Link href={`/admin/orders/${o.id}`} className="font-mono font-semibold after:absolute after:inset-0 group-hover:text-lime">
                      {o.id}
                    </Link>
                    <p className="text-xs text-fg-3">{dateTimeIn(o.createdAt, settings.supportHours.timeZone)}</p>
                    {/* On phones there is no room for a status column, so it sits under the number. */}
                    <span className="mt-1.5 grid justify-items-start gap-1 sm:hidden">
                      <Status status={o.status} check={needsPaymentCheck(o.status, crypto[o.id])} />
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-semibold">{o.customerName}</p>
                    <p className="text-xs break-all text-fg-3">
                      {o.customerEmail} · via {o.channel}
                    </p>
                  </td>
                  <td className="hidden px-4 py-3 text-fg-2 md:table-cell"><span className="line-clamp-2">{o.lines.map((l) => `${l.title} (${l.planLabel})`).join(", ")}</span></td>
                  <td className="px-4 py-3 text-right font-mono">{formatUsd(o.totalCents)}</td>
                  <td className="hidden px-4 py-3 whitespace-nowrap sm:table-cell">
                    <span className="grid justify-items-start gap-1">
                      <Status status={o.status} check={needsPaymentCheck(o.status, crypto[o.id])} />
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {pages > 1 && (
        <nav aria-label="Pages" className="mt-4 flex flex-wrap items-center justify-between gap-3 text-sm">
          <p className="text-fg-3">
            {(page - 1) * PER_PAGE + 1}–{(page - 1) * PER_PAGE + orders.length} of {total} orders
          </p>
          <div className="flex items-center gap-2">
            {page > 1 && (
              <Link href={tab(status, page - 1)} rel="prev" className="btn btn-ghost">
                ← Newer
              </Link>
            )}
            <span className="text-fg-3">
              Page {page} of {pages}
            </span>
            {page < pages && (
              <Link href={tab(status, page + 1)} rel="next" className="btn btn-ghost">
                Older →
              </Link>
            )}
          </div>
        </nav>
      )}
    </>
  );
}

function Status({ status, check }: { status: OrderStatus; check: boolean }) {
  return (
    <>
      <Badge tone={statusInfo[status].tone}>{statusInfo[status].label}</Badge>
      {check && <Badge tone="warn">Check payment</Badge>}
    </>
  );
}
