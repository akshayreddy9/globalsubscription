import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Badge, Card, PageTitle } from "@/components/admin/kit";
import { BalanceForm, ResellerEditor, RotateKey } from "@/components/admin/reseller-manager";
import { TopUps } from "@/components/admin/top-ups";
import { dateIn, dateTimeIn } from "@/lib/admin/time";
import { readTopUps } from "@/lib/db/crypto";
import { readSettings } from "@/lib/db/repo";
import { ownerEmail, readLedger, readReseller, recentApiOrders } from "@/lib/db/resellers";
import { formatUsd } from "@/lib/money";
import { isOrderStatus, statusInfo } from "@/lib/orders/pricing";
import { absoluteUrl } from "@/lib/seo";

export const metadata: Metadata = { title: "Reseller" };

const kindLabel = { topup: "Payment received", adjust: "Correction", order: "API order", refund: "Order refund" } as const;

export default async function ResellerPage({ params }: PageProps<"/admin/resellers/[id]">) {
  const { id: raw } = await params;
  const id = /^\d{1,9}$/.test(raw) ? Number(raw) : NaN;
  const reseller = Number.isFinite(id) ? await readReseller(id) : undefined;
  if (!reseller) notFound();
  const [ledger, orders, owner, topUps, settings] = await Promise.all([readLedger(reseller.id), recentApiOrders(reseller.id), ownerEmail(reseller.id), readTopUps({ resellerId: reseller.id, limit: 50 }), readSettings()]);
  const { timeZone } = settings.supportHours;
  const when = (iso: string) => dateTimeIn(iso, timeZone);
  const endpoint = absoluteUrl("/api/v2");

  return (
    <>
      <p className="mb-3 text-sm">
        <Link href="/admin/resellers" className="text-fg-3 hover:text-fg">
          ← Resellers
        </Link>
      </p>
      <PageTitle
        title={reseller.name}
        description={`Since ${dateIn(reseller.createdAt, timeZone)} · ${reseller.orders} API orders · ${reseller.discountPct}% off your prices (API orders)${owner ? ` · customer account: ${owner}` : ""}`}
        actions={reseller.active ? <Badge tone="good">API access on</Badge> : <Badge tone="bad">API access paused</Badge>}
      />

      <div className="grid gap-6">
        {topUps.length > 0 && (
          <Card title="Crypto payments into this balance" description="Newest first. Full payments are added automatically; the ones marked in orange need you.">
            <TopUps topUps={topUps} timeZone={timeZone} />
          </Card>
        )}
        <BalanceForm reseller={reseller} />
        <ResellerEditor reseller={reseller} />
        <RotateKey reseller={reseller} endpoint={endpoint} timeZone={timeZone} />

        <Card title="API orders" description="Deliver these from the order page: add the activation details there and mark it delivered — the reseller's panel picks up “Completed” and the details automatically.">
          {orders.length === 0 ? (
            <p className="text-sm text-fg-3">No orders yet.</p>
          ) : (
            <div className="-mx-2 overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="text-left text-xs text-fg-3">
                  <tr>
                    <th className="px-2 py-2 font-semibold">API #</th>
                    <th className="px-2 py-2 font-semibold">Service</th>
                    <th className="hidden px-2 py-2 font-semibold sm:table-cell">For</th>
                    <th className="px-2 py-2 text-right font-semibold">Charged</th>
                    <th className="px-2 py-2 font-semibold">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.05]">
                  {orders.map((o) => (
                    <tr key={o.num}>
                      <td className="px-2 py-2">
                        <Link href={`/admin/orders/${o.orderId}`} className="font-mono font-semibold hover:text-lime">
                          {o.num}
                        </Link>
                        <p className="text-xs text-fg-3">{when(o.createdAt)}</p>
                      </td>
                      <td className="px-2 py-2">
                        {o.title}
                        {o.quantity > 1 && <span className="text-fg-3"> × {o.quantity}</span>}
                      </td>
                      <td className="hidden max-w-48 truncate px-2 py-2 text-fg-3 sm:table-cell">{o.link}</td>
                      <td className="px-2 py-2 text-right font-mono">
                        {formatUsd(o.chargeCents)}
                        {o.refunded && <p className="text-xs text-fg-3">returned</p>}
                      </td>
                      <td className="px-2 py-2">{isOrderStatus(o.status) ? <Badge tone={statusInfo[o.status].tone}>{statusInfo[o.status].label}</Badge> : o.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        <Card title="Balance history" description="Every top-up, order charge and refund, newest first.">
          {ledger.length === 0 ? (
            <p className="text-sm text-fg-3">No balance changes yet.</p>
          ) : (
            <div className="-mx-2 overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="text-left text-xs text-fg-3">
                  <tr>
                    <th className="px-2 py-2 font-semibold">When</th>
                    <th className="px-2 py-2 font-semibold">What</th>
                    <th className="px-2 py-2 text-right font-semibold">Amount</th>
                    <th className="px-2 py-2 text-right font-semibold">Balance</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.05]">
                  {ledger.map((e) => (
                    <tr key={e.id}>
                      <td className="px-2 py-2 whitespace-nowrap text-fg-3">{when(e.createdAt)}</td>
                      <td className="px-2 py-2">
                        {kindLabel[e.kind]}
                        {e.orderId && (
                          <>
                            {" "}
                            <Link href={`/admin/orders/${e.orderId}`} className="font-mono text-xs text-fg-3 hover:text-lime">
                              {e.orderId}
                            </Link>
                          </>
                        )}
                        {e.note && <p className="text-xs text-fg-3">{e.note}</p>}
                      </td>
                      <td className={`px-2 py-2 text-right font-mono ${e.amountCents < 0 ? "text-fg-2" : "text-good"}`}>
                        {e.amountCents > 0 ? "+" : "−"}
                        {formatUsd(Math.abs(e.amountCents))}
                      </td>
                      <td className="px-2 py-2 text-right font-mono">{formatUsd(e.balanceAfterCents)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </div>
    </>
  );
}
