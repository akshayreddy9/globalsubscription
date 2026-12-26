import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AddBalance, ApiKeyPanel, DemoSignIn, SignInForm, SignOutButton } from "@/components/account";
import { Icon, PageHeader } from "@/components/ui";
import { signInAvailable } from "@/lib/account/email";
import { DEMO_EMAIL, demoEnabled } from "@/lib/account/logic";
import { currentCustomer } from "@/lib/account/session";
import { channelHref, channelIcons, channelLabels, enabledChannels } from "@/lib/contact";
import { getSettings } from "@/lib/data";
import { ordersForAccount } from "@/lib/db/customers";
import { readLedger, recentApiOrders, walletForCustomer } from "@/lib/db/resellers";
import { formatUsd } from "@/lib/money";
import { cryptoEnabled } from "@/lib/payments/crypto";
import { isOrderStatus, statusInfo } from "@/lib/orders/pricing";
import { absoluteUrl, paths } from "@/lib/seo";

export const metadata: Metadata = {
  title: "Your account",
  description: "Your orders, balance and API key.",
  alternates: { canonical: paths.account() },
  robots: { index: false, follow: true },
};

export default function AccountPage() {
  return (
    <>
      <PageHeader eyebrow="Account" title="Your account" intro="Your orders, balance and reseller API key in one place. An account is optional — you can always order without one." />
      <div className="container-x pt-10">
        <Suspense fallback={<div className="card h-64 animate-pulse" />}>
          <AccountArea />
        </Suspense>
      </div>
    </>
  );
}

const toneText = { good: "text-good", bad: "text-bad", warn: "text-coral", neutral: "text-fg-2", lime: "text-lime" } as const;
const when = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { dateStyle: "medium" });
const kindLabel = { topup: "Balance added", adjust: "Correction", order: "Order", refund: "Refund" } as const;

async function AccountArea() {
  const customer = await currentCustomer();
  if (!customer) {
    return (
      <div className="mx-auto grid max-w-md gap-4">
        {demoEnabled() && <DemoSignIn />}
        {/* With the demo on and email not set up yet, the demo is the only way in. */}
        {(signInAvailable() || !demoEnabled()) && <SignInForm available={signInAvailable()} />}
      </div>
    );
  }

  const [settings, wallet] = await Promise.all([getSettings(), walletForCustomer(customer.id)]);
  const [orders, ledger, apiOrders] = await Promise.all([
    ordersForAccount(customer.email, wallet?.id ?? null),
    wallet ? readLedger(wallet.id, 20) : Promise.resolve([]),
    wallet ? recentApiOrders(wallet.id, 10) : Promise.resolve([]),
  ]);
  const message = `Hi, I'd like to add balance to my ${settings.name} account (${customer.email}). Amount: $`;
  const links = enabledChannels(settings).map((c) => ({ label: channelLabels[c], icon: channelIcons[c], href: channelHref(settings, c, message, `Add balance — ${customer.email}`), external: c !== "email" }));

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6">
      <div className="card flex flex-wrap items-center justify-between gap-3 p-5">
        <p className="min-w-0 text-sm break-words text-fg-2">
          Signed in as <strong className="break-all text-fg">{customer.email}</strong>
        </p>
        <SignOutButton />
      </div>
      {customer.email === DEMO_EMAIL && (
        <p className="rounded-2xl border border-coral/30 bg-coral/10 p-4 text-sm text-fg-2">
          <strong className="text-coral">Demo account.</strong> Everyone trying the site shares it, so others can see what you do here. Don&apos;t enter real names, emails or payment details.
        </p>
      )}

      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-2">
        <section className="card grid min-w-0 grid-cols-[minmax(0,1fr)] content-start gap-4 p-5 sm:p-6">
          <div className="flex flex-col items-start justify-between gap-3 sm:flex-row">
            <div>
              <h2 className="text-lg font-extrabold">Balance</h2>
              <p className="mt-1 text-sm text-fg-2">Pay for website orders instantly at checkout, and for orders through the reseller API. The order total is taken from your balance automatically.</p>
            </div>
            <p className="font-display text-3xl font-bold tabular-nums">{formatUsd(wallet?.balanceCents ?? 0)}</p>
          </div>
          {wallet && !wallet.active && <p className="rounded-xl bg-bad/10 p-3 text-sm text-bad">Your balance is paused. Please message us.</p>}
          <AddBalance hasBalance={Boolean(wallet)} links={links} crypto={cryptoEnabled()} />
          {ledger.length > 0 && (
            <ul className="divide-y divide-edge text-sm">
              {ledger.map((e) => (
                <li key={e.id} className="flex items-center justify-between gap-3 py-2">
                  <span>
                    {kindLabel[e.kind]}
                    {e.orderId && <span className="font-mono text-xs text-fg-3"> {e.orderId}</span>}
                    <span className="block text-xs text-fg-3">{when(e.createdAt)}</span>
                  </span>
                  <span className={`font-mono ${e.amountCents > 0 ? "text-good" : "text-fg-2"}`}>
                    {e.amountCents > 0 ? "+" : "−"}
                    {formatUsd(Math.abs(e.amountCents))}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="card grid min-w-0 grid-cols-[minmax(0,1fr)] content-start gap-4 p-5 sm:p-6">
          <div>
            <h2 className="text-lg font-extrabold">Reseller API</h2>
            <p className="mt-1 text-sm text-fg-2">
              Sell our services from your own website or panel. Add the API URL and your key to your panel; orders are paid from your balance and delivered by us.{" "}
              <Link href={paths.resellers()} className="text-lime hover:underline">
                API docs
              </Link>
            </p>
          </div>
          <ApiKeyPanel keyPreview={wallet?.keyPrefix || null} endpoint={absoluteUrl("/api/v2")} />
          {apiOrders.length > 0 && (
            <div>
              <h3 className="text-sm font-extrabold">Recent API orders</h3>
              <ul className="mt-2 divide-y divide-edge text-sm">
                {apiOrders.map((o) => (
                  <li key={o.num} className="flex items-center justify-between gap-3 py-2">
                    <span className="min-w-0">
                      <span className="font-mono">#{o.num}</span> <span className="text-fg-2">{o.title}</span>
                      <span className="block truncate text-xs text-fg-3">for {o.link}</span>
                    </span>
                    <span className={`shrink-0 text-xs font-semibold ${isOrderStatus(o.status) ? toneText[statusInfo[o.status].tone] : ""}`}>{isOrderStatus(o.status) ? statusInfo[o.status].label : o.status}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      </div>

      <section className="card p-6">
        <h2 className="text-lg font-extrabold">My orders</h2>
        {orders.length === 0 ? (
          <p className="mt-2 text-sm text-fg-2">
            No orders with this email yet.{" "}
            <Link href={paths.shop()} className="text-lime hover:underline">
              Browse subscriptions
            </Link>
          </p>
        ) : (
          <ul className="mt-3 divide-y divide-edge">
            {orders.map((o) => (
              <li key={o.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <p className="font-mono text-sm font-semibold">{o.id}</p>
                  <p className="truncate text-sm text-fg-2">{o.title}</p>
                  <p className="text-xs text-fg-3">
                    {when(o.createdAt)} · {formatUsd(o.totalCents)}
                    {o.paidFromBalance && " · paid from balance"}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <span className={`text-sm font-semibold ${toneText[statusInfo[o.status]?.tone ?? "neutral"]}`}>{statusInfo[o.status]?.label ?? o.status}</span>
                  <Link href={`${paths.track()}?order=${encodeURIComponent(o.id)}`} className="chip hover:border-lime">
                    <Icon name="arrow" className="size-3.5" /> Track
                  </Link>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
