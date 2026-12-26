import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Badge, PageTitle } from "@/components/admin/kit";
import { OrderPanel } from "@/components/admin/order-panel";
import { SignInPanel } from "@/components/admin/sign-in-panel";
import { LoginPanel } from "@/components/admin/login-panel";
import { dateTimeIn } from "@/lib/admin/time";
import { credentialsEnabled, KEEP_LOGIN_DAYS } from "@/lib/credentials";
import { readSealedLogin, readSealedSignIn } from "@/lib/db/credentials";
import { cryptoPaymentForOrder } from "@/lib/db/crypto";
import { readOrder } from "@/lib/db/ops";
import { readSettings } from "@/lib/db/repo";
import { apiOrderFor, walletPaymentFor } from "@/lib/db/resellers";
import { formatUsd } from "@/lib/money";
import { refundsReseller } from "@/lib/reseller/logic";
import { statusInfo } from "@/lib/orders/pricing";
import { CRYPTO_REVIEW } from "@/lib/payments/crypto";
import { cryptoStatusLabel } from "@/lib/payments/labels";
import { absoluteUrl } from "@/lib/seo";

export const metadata: Metadata = { title: "Order" };

export default async function OrderPage({ params }: PageProps<"/admin/orders/[id]">) {
  const { id } = await params;
  await connection(); // saved sign-ins and logins expire, so what shows depends on the current time
  const [order, settings, api, wallet, crypto, signIn, login] = await Promise.all([readOrder(id), readSettings(), apiOrderFor(id), walletPaymentFor(id), cryptoPaymentForOrder(id), readSealedSignIn(id), readSealedLogin(id)]);
  if (!order) notFound();
  const info = statusInfo[order.status];
  const { timeZone } = settings.supportHours;
  const when = (iso: string) => dateTimeIn(iso, timeZone);
  const balance = wallet ? { cents: wallet.amountCents, returned: wallet.refunded } : api ? { cents: api.chargeCents, returned: api.refunded } : null;
  // Orders from before customers could choose have no `account`; the box shows for those too.
  const wantsLogin = !api && (order.account?.startsWith("New ready account") ?? true);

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
            <h2 className="font-sans text-base font-extrabold tracking-normal">Items</h2>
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
                  <dt>{api ? "Reseller discount" : `Coupon ${order.coupon}`}</dt>
                  <dd className="font-mono">−{formatUsd(order.discountCents)}</dd>
                </div>
              )}
              <div className="flex justify-between text-base font-bold">
                <dt>Total to charge</dt>
                <dd className="font-mono">{formatUsd(order.totalCents)} USD</dd>
              </div>
            </dl>
          </section>

          {api && (
            <section className="rounded-2xl border border-sky/25 bg-sky/[0.05] p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-sans text-base font-extrabold tracking-normal">Reseller API order #{api.num}</h2>
                {api.refunded && <Badge tone="warn">Charge returned to balance</Badge>}
              </div>
              <p className="mt-1 text-xs text-fg-3">Paid from the reseller&apos;s balance. Deliver it, add the delivery details on the right, then mark it Delivered — the reseller&apos;s system picks the status up automatically.</p>
              <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
                <div>
                  <dt className="text-xs text-fg-3">Reseller</dt>
                  <dd className="mt-0.5 font-semibold">
                    <Link href={`/admin/resellers/${api.resellerId}`} className="hover:text-lime">
                      {api.resellerName}
                    </Link>
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-fg-3">Activate for (customer account)</dt>
                  <dd className="mt-0.5 font-mono font-semibold break-all text-lime">{api.link}</dd>
                </div>
                <div>
                  <dt className="text-xs text-fg-3">Charged to reseller</dt>
                  <dd className="mt-0.5 font-mono font-semibold">{formatUsd(api.chargeCents)}</dd>
                </div>
                <div>
                  <dt className="text-xs text-fg-3">Service · quantity</dt>
                  <dd className="mt-0.5 font-mono font-semibold">
                    #{api.serviceNum} · {api.quantity}
                  </dd>
                </div>
              </dl>
            </section>
          )}

          {wallet && (
            <section className="rounded-2xl border border-lime/25 bg-lime/[0.04] p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-sans text-base font-extrabold tracking-normal">Paid from account balance</h2>
                {wallet.refunded && <Badge tone="warn">Returned to balance</Badge>}
              </div>
              <p className="mt-1 text-sm text-fg-2">
                {formatUsd(wallet.amountCents)} was taken from the customer&apos;s{" "}
                <Link href={`/admin/resellers/${wallet.resellerId}`} className="text-lime hover:underline">
                  balance
                </Link>
                . No payment link is needed — deliver it and mark it Delivered. Cancelling or refunding returns the amount to their balance.
              </p>
            </section>
          )}

          {crypto && (
            <section className={`rounded-2xl border p-5 sm:p-6 ${crypto.settled ? "border-lime/25 bg-lime/[0.04]" : "border-white/[0.07] bg-white/[0.02]"}`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-sans text-base font-extrabold tracking-normal">Crypto payment (NOWPayments)</h2>
                <Badge tone={crypto.settled ? "good" : [...CRYPTO_REVIEW, "failed", "expired"].includes(crypto.status) ? "warn" : "neutral"}>{cryptoStatusLabel[crypto.status] ?? crypto.status}</Badge>
              </div>
              <p className="mt-1 text-sm text-fg-2">
                {crypto.settled
                  ? "Paid and confirmed automatically. Deliver it and mark it Delivered."
                  : CRYPTO_REVIEW.includes(crypto.status)
                    ? "Money arrived, but not the exact amount in one payment. Check the total in your NOWPayments dashboard. If you're happy to accept it, set the order to Paid; otherwise agree the rest or a refund with the customer."
                    : "The order is marked paid automatically once the payment is confirmed. No payment link is needed."}{" "}
                Refunds for crypto payments are made from the NOWPayments dashboard.
              </p>
              <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-3">
                <div>
                  <dt className="text-xs text-fg-3">Asked for</dt>
                  <dd className="mt-0.5 font-mono font-semibold">{formatUsd(crypto.amountCents)}</dd>
                </div>
                <div>
                  <dt className="text-xs text-fg-3">Paid</dt>
                  <dd className="mt-0.5 font-mono font-semibold">{crypto.paidAmount ? `${crypto.paidAmount} ${(crypto.payCurrency ?? "").toUpperCase()}` : "—"}</dd>
                </div>
                <div>
                  <dt className="text-xs text-fg-3">NOWPayments payment ID</dt>
                  <dd className="mt-0.5 font-mono font-semibold break-all">{crypto.paymentId ?? "—"}</dd>
                </div>
              </dl>
            </section>
          )}

          <section className="rounded-2xl border border-white/[0.07] bg-white/[0.02] p-5 sm:p-6">
            <h2 className="font-sans text-base font-extrabold tracking-normal">{api ? "Reseller contact" : "Customer"}</h2>
            <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
              {(
                [
                  ["Name", order.customerName],
                  ["Email", order.customerEmail],
                  ["WhatsApp / phone", order.customerPhone],
                  ["Set up on", order.account],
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
          {signIn && (
            <section className="rounded-2xl border border-lime/20 bg-lime/[0.03] p-5 sm:p-6">
              <h2 className="font-sans text-base font-extrabold tracking-normal">Customer sign-in details</h2>
              <div className="mt-2">
                <SignInPanel orderId={order.id} savedAt={signIn.createdAt} viewedAt={signIn.viewedAt} timeZone={timeZone} />
              </div>
            </section>
          )}
        </div>
        <OrderPanel
          key={order.id}
          order={order}
          isApi={Boolean(api)}
          balance={balance}
          crypto={crypto ? { settled: crypto.settled, review: CRYPTO_REVIEW.includes(crypto.status) } : null}
          missingLogin={order.account?.startsWith("New ready account") === true && !login}
          hasLogin={Boolean(login)}
          trackUrl={absoluteUrl(`/track-order?order=${encodeURIComponent(order.id)}`)}
          loginPanel={
            wantsLogin || login ? (
              <LoginPanel key={login?.createdAt ?? "none"} orderId={order.id} saved={login ? { createdAt: login.createdAt, seenAt: login.seenAt } : null} enabled={credentialsEnabled()} delivered={order.status === "delivered"} stopped={refundsReseller(order.status)} keepDays={KEEP_LOGIN_DAYS} timeZone={timeZone} />
            ) : null
          }
          storeName={settings.name} reviewUrl={order.reviewToken ? absoluteUrl(`/review?t=${order.reviewToken}`) : null} />
      </div>
    </>
  );
}
