import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Badge, PageTitle } from "@/components/admin/kit";
import { OrderPanel } from "@/components/admin/order-panel";
import { readOrder } from "@/lib/db/ops";
import { readSettings } from "@/lib/db/repo";
import { formatUsd } from "@/lib/money";
import { statusInfo } from "@/lib/orders/pricing";
import { absoluteUrl } from "@/lib/seo";

export const metadata: Metadata = { title: "Order" };

export default async function OrderPage({ params }: PageProps<"/admin/orders/[id]">) {
  const { id } = await params;
  const [order, settings] = await Promise.all([readOrder(id), readSettings()]);
  if (!order) notFound();
  const info = statusInfo[order.status];
  const when = (iso: string) => new Date(iso).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" });

  return (
    <>
      <PageTitle
        title={order.id}
        description={`Placed ${when(order.createdAt)} via ${order.channel} · last updated ${when(order.updatedAt)}`}
        actions={
          <>
            <Badge tone={info.tone}>{info.label}</Badge>
            <Link href="/admin/orders" className="btn btn-ghost">
              ← All orders
            </Link>
          </>
        }
      />
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
        <div className="grid content-start gap-6">
          <section className="rounded-2xl border border-white/[0.07] bg-white/[0.02] p-5 sm:p-6">
            <h2 className="font-sans text-base font-bold tracking-normal">Items</h2>
            <p className="mt-1 text-xs text-fg-3">Prices were re-checked against the catalog when the order was placed.</p>
            <ul className="mt-4 divide-y divide-white/[0.06]">
              {order.lines.map((l) => (
                <li key={l.planId} className="flex items-center justify-between gap-4 py-3 text-sm">
                  <div>
                    <Link href={`/product/${l.slug}`} target="_blank" className="font-semibold hover:text-lime">
                      {l.title}
                    </Link>
                    <p className="text-xs text-fg-3">
                      {l.planLabel} · {formatUsd(l.unitCents)} × {l.qty} · <span className="font-mono">{l.planId}</span>
                    </p>
                  </div>
                  <span className="font-mono">{formatUsd(l.totalCents)}</span>
                </li>
              ))}
            </ul>
            <dl className="mt-2 grid gap-1.5 border-t border-white/[0.06] pt-4 text-sm">
              <div className="flex justify-between text-fg-2">
                <dt>Subtotal</dt>
                <dd className="font-mono">{formatUsd(order.subtotalCents)}</dd>
              </div>
              {order.discountCents > 0 && (
                <div className="flex justify-between text-good">
                  <dt>Coupon {order.coupon}</dt>
                  <dd className="font-mono">−{formatUsd(order.discountCents)}</dd>
                </div>
              )}
              <div className="flex justify-between text-base font-bold">
                <dt>Total to charge</dt>
                <dd className="font-mono">{formatUsd(order.totalCents)} USD</dd>
              </div>
            </dl>
          </section>

          <section className="rounded-2xl border border-white/[0.07] bg-white/[0.02] p-5 sm:p-6">
            <h2 className="font-sans text-base font-bold tracking-normal">Customer</h2>
            <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
              {(
                [
                  ["Name", order.customerName],
                  ["Email", order.customerEmail],
                  ["WhatsApp / phone", order.customerPhone],
                  ["Country", order.country],
                ] as const
              ).map(([k, v]) => (
                <div key={k}>
                  <dt className="text-xs text-fg-3">{k}</dt>
                  <dd className="mt-0.5 font-semibold break-all">{v || "—"}</dd>
                </div>
              ))}
            </dl>
            {order.note && (
              <div className="mt-4 rounded-xl border border-white/[0.06] bg-black/20 p-3 text-sm">
                <p className="text-xs text-fg-3">Customer note</p>
                <p className="mt-1 whitespace-pre-line text-fg-2">{order.note}</p>
              </div>
            )}
          </section>
        </div>
        <OrderPanel key={order.id} order={order} storeName={settings.name} reviewUrl={order.reviewToken ? absoluteUrl(`/review?t=${order.reviewToken}`) : null} />
      </div>
    </>
  );
}
