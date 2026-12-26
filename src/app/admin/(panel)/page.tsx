import type { Metadata } from "next";
import Link from "next/link";
import { PageTitle } from "@/components/admin/kit";
import { countTopUps, cryptoStatuses } from "@/lib/db/crypto";
import { dailyOrderTotals, openCounts, orderStats, readOrders, type DayTotal } from "@/lib/db/ops";
import { readCategories, readPolicies, readProducts, readRedirects, readSettings } from "@/lib/db/repo";
import { statusInfo } from "@/lib/orders/pricing";
import { emailConfigured } from "@/lib/account/email";
import { demoEnabled } from "@/lib/account/logic";
import { credentialsEnabled } from "@/lib/credentials";
import { cryptoEnabled, needsPaymentCheck } from "@/lib/payments/crypto";
import { Badge } from "@/components/admin/kit";
import { formatUsd } from "@/lib/money";

export const metadata: Metadata = { title: "Dashboard" };

export default async function Dashboard() {
  const settings = await readSettings();
  const [rows, categories, policies, redirects, stats, open, recent, days, stuckTopUps] = await Promise.all([
    readProducts({ includeInactive: true }),
    readCategories(),
    readPolicies(),
    readRedirects(),
    orderStats(),
    openCounts(),
    readOrders({ limit: 6 }),
    dailyOrderTotals(14, settings.supportHours.timeZone),
    countTopUps(true),
  ]);
  const crypto = await cryptoStatuses(recent.filter((o) => o.channel === "crypto").map((o) => o.id));
  const live = rows.filter((r) => r.active);
  const plans = live.flatMap((r) => r.product.plans.map((p) => ({ product: r.product, plan: p })));
  const outOfStock = plans.filter((x) => !x.plan.inStock);

  // Launch readiness: everything the store still needs before it takes real orders.
  // Items without a link are switched on where the site is hosted, not in this panel.
  const checks: { done: boolean; label: string; hint?: string; href?: string }[] = [
    { done: !settings.previewMode, label: "Turn off preview mode", hint: "The banner says prices are samples until you switch it off.", href: "/admin/settings#identity" },
    { done: !settings.contact.email.endsWith("@example.com"), label: "Set your real support email", href: "/admin/settings#contact" },
    { done: Boolean(settings.contact.whatsapp || settings.contact.telegram || settings.contact.instagram), label: "Add WhatsApp, Telegram or Instagram", hint: "They show as support buttons across the store.", href: "/admin/settings#contact" },
    { done: !/to be confirmed/i.test(settings.legalEntity) && settings.legalEntity.length > 0, label: "Add your legal business name", href: "/admin/settings#identity" },
    { done: Boolean(settings.registration), label: "Add a registration / GST number", hint: "Competitors show theirs in the footer to build trust.", href: "/admin/settings#identity" },
    { done: policies.length > 0 && policies.every((p) => p.reviewed), label: "Have your policies reviewed", hint: `${policies.filter((p) => !p.reviewed).length} still marked draft (hidden from search).`, href: "/admin/policies" },
    { done: Boolean(settings.reviewsUrl), label: "Link a public review profile", hint: "e.g. Trustpilot — only real reviews.", href: "/admin/settings#links" },
    { done: settings.socials.length > 0, label: "Add social profiles", href: "/admin/settings#links" },
    { done: emailConfigured(), label: "Set up store emails", hint: "Off: customers get no order emails and no sign-in codes. Add SMTP_HOST, SMTP_USER and SMTP_PASS in Vercel, then redeploy." },
    { done: cryptoEnabled(), label: "Set up crypto payments", hint: "Off: customers can't pay on the site. Add NOWPAYMENTS_API_KEY and NOWPAYMENTS_IPN_SECRET in Vercel, then redeploy." },
    { done: credentialsEnabled(), label: "Set up password protection", hint: "Off: checkout can't accept customers' sign-in details. Add CREDENTIALS_KEY in Vercel, then redeploy." },
    { done: !demoEnabled(), label: "Switch off the demo account", hint: "On: anyone can sign in to one shared demo account. Remove ACCOUNT_DEMO in Vercel, then redeploy." },
  ];
  const doneCount = checks.filter((c) => c.done).length;
  const pct = Math.round((doneCount / checks.length) * 100);

  const unpaid = stats.newCount + stats.awaiting - stats.toCheck;
  const tiles = [
    { label: "Orders waiting for you", value: String(stats.toDeliver + stats.toCheck), sub: [stats.toDeliver ? `${stats.toDeliver} paid, to deliver` : "", stats.toCheck ? `${stats.toCheck} to check` : "", unpaid ? `${unpaid} not paid yet` : ""].filter(Boolean).join(" · ") || "Nothing waiting", href: stats.toDeliver ? "/admin/orders?status=paid" : "/admin/orders", accent: stats.toDeliver + stats.toCheck ? "from-lime/30" : "from-lime/10" },
    { label: "Paid, last 30 days", value: formatUsd(stats.paid30Cents), sub: `${stats.orders30} orders · ${stats.delivered} delivered all-time`, href: "/admin/orders", accent: "from-good/20" },
    { label: "Needs a reply", value: String(open.pendingReviews + open.openRequests), sub: `${open.pendingReviews} reviews · ${open.openRequests} requests`, href: open.pendingReviews ? "/admin/reviews" : "/admin/requests", accent: open.pendingReviews + open.openRequests ? "from-coral/30" : "from-sky/15" },
    { label: "Live products", value: String(live.length), sub: `${outOfStock.length} plan(s) out of stock · ${categories.length} categories · ${Object.keys(redirects).length} redirects`, href: "/admin/products", accent: "from-[#b48cff]/25" },
  ];


  return (
    <>
      <PageTitle
        title={`Welcome back`}
        description={`Everything on ${settings.name} — products, prices, stock, texts and settings — is edited here and goes live instantly.`}
        actions={
          <>
            <Link href="/admin/products/new" className="btn btn-primary">
              + New product
            </Link>
            <Link href="/" target="_blank" className="btn btn-ghost">
              View store ↗
            </Link>
          </>
        }
      />

      {stuckTopUps > 0 && (
        <Link href="/admin/resellers" className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-coral/35 bg-coral/[0.06] px-5 py-4 text-sm transition hover:border-coral/60">
          <span>
            <strong className="font-semibold">{stuckTopUps === 1 ? "1 balance payment needs" : `${stuckTopUps} balance payments need`} you.</strong> <span className="text-fg-2">Money arrived but wasn&apos;t added to the customer&apos;s balance.</span>
          </span>
          <span className="font-semibold text-coral">Check →</span>
        </Link>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {tiles.map((s) => (
          <Link key={s.label} href={s.href} className={`group relative overflow-hidden rounded-2xl border border-white/[0.07] bg-gradient-to-br ${s.accent} via-transparent to-transparent p-5 transition hover:-translate-y-0.5 hover:border-white/15`}>
            <p className="text-[13px] font-semibold text-fg-2">{s.label}</p>
            <p className="mt-3 font-display text-3xl font-semibold tabular-nums">{s.value}</p>
            <p className="mt-1 text-xs text-fg-3">{s.sub}</p>
            <span className="absolute top-5 right-5 text-fg-3 transition group-hover:translate-x-0.5 group-hover:text-fg">→</span>
          </Link>
        ))}
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[1fr_1.15fr]">
      <OrdersChart days={days} />
      <section className="rounded-2xl border border-white/[0.07] bg-white/[0.02] p-5 sm:p-6">
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-sans text-base font-extrabold tracking-normal">Latest orders</h2>
          <Link href="/admin/orders" className="text-xs font-semibold text-fg-3 hover:text-fg">
            All orders →
          </Link>
        </div>
        {recent.length === 0 ? (
          <p className="mt-4 rounded-xl border border-dashed border-white/10 px-4 py-8 text-center text-sm text-fg-3">No orders yet. They appear here as soon as a customer sends their cart.</p>
        ) : (
          <ul className="mt-3 divide-y divide-white/[0.05]">
            {recent.map((o) => (
              <li key={o.id}>
                <Link href={`/admin/orders/${o.id}`} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-2.5 text-sm transition hover:text-lime">
                  <span className="font-mono font-semibold">{o.id}</span>
                  <span className="min-w-0 flex-1 truncate text-fg-2">
                    {o.customerName} · {o.lines.map((l) => l.title).join(", ")}
                  </span>
                  <span className="font-mono">{formatUsd(o.totalCents)}</span>
                  {needsPaymentCheck(o.status, crypto[o.id]) && <Badge tone="warn">Check payment</Badge>}
                  <Badge tone={statusInfo[o.status].tone}>{statusInfo[o.status].label}</Badge>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1.35fr_1fr]">
        <section className="rounded-2xl border border-white/[0.07] bg-white/[0.02] p-5 sm:p-6">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="font-sans text-base font-extrabold tracking-normal">Launch checklist</h2>
              <p className="mt-1 text-sm text-fg-3">
                {doneCount} of {checks.length} done
              </p>
            </div>
            <div className="relative grid size-16 place-items-center">
              <svg viewBox="0 0 36 36" className="absolute inset-0 -rotate-90">
                <circle cx="18" cy="18" r="15.5" fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="3" />
                <circle cx="18" cy="18" r="15.5" fill="none" stroke="var(--color-lime)" strokeWidth="3" strokeLinecap="round" strokeDasharray={`${(pct / 100) * 97.4} 97.4`} />
              </svg>
              <span className="font-mono text-sm font-semibold">{pct}%</span>
            </div>
          </div>
          <ul className="mt-5 grid gap-1.5">
            {checks.map((c) => (
              <li key={c.label}>
                <CheckRow href={c.href}>
                  <span className={`mt-0.5 grid size-5 shrink-0 place-items-center rounded-full ${c.done ? "bg-good/15 text-good" : "border border-white/15"}`}>
                    {c.done && (
                      <svg viewBox="0 0 24 24" className="size-3" fill="none" stroke="currentColor" strokeWidth={3} aria-hidden>
                        <path d="m5 12.5 4.5 4.5L19 7.5" />
                      </svg>
                    )}
                  </span>
                  <span className="grid min-w-0 flex-1">
                    <span className={`text-sm font-semibold ${c.done ? "text-fg-3 line-through decoration-fg-3/40" : "text-fg"}`}>{c.label}</span>
                    {!c.done && c.hint && <span className="text-xs text-fg-3">{c.hint}</span>}
                  </span>
                  {!c.done && c.href && <span className="text-xs font-semibold text-lime opacity-0 transition group-hover:opacity-100">Fix →</span>}
                </CheckRow>
              </li>
            ))}
          </ul>
        </section>

        <section className="rounded-2xl border border-white/[0.07] bg-white/[0.02] p-5 sm:p-6">
          <h2 className="font-sans text-base font-extrabold tracking-normal">Needs attention</h2>
          {outOfStock.length === 0 ? (
            <p className="mt-4 rounded-xl border border-dashed border-white/10 px-4 py-8 text-center text-sm text-fg-3">All plans are in stock. Nice.</p>
          ) : (
            <ul className="mt-4 grid gap-2">
              {outOfStock.slice(0, 8).map(({ product, plan }) => (
                <li key={plan.id}>
                  <Link href={`/admin/products/${product.id}`} className="flex items-center justify-between gap-3 rounded-xl border border-white/[0.06] bg-black/20 px-3.5 py-2.5 text-sm transition hover:border-white/15">
                    <span className="min-w-0 truncate font-semibold">{product.title}</span>
                    <span className="shrink-0 rounded-full bg-coral/12 px-2 py-0.5 text-[11px] font-bold text-coral">{plan.label} · out</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
          <h3 className="mt-7 font-sans text-sm font-extrabold tracking-normal text-fg-2">Quick edits</h3>
          <div className="mt-3 grid grid-cols-2 gap-2">
            {[
              ["Announcement bar", "/admin/settings#promo"],
              ["Homepage hero", "/admin/settings#home"],
              ["Currency rates", "/admin/settings#currency"],
              ["Home FAQs", "/admin/content"],
            ].map(([label, href]) => (
              <Link key={href} href={href} className="rounded-xl border border-white/[0.06] bg-black/20 px-3 py-2.5 text-[13px] font-semibold text-fg-2 transition hover:border-lime/40 hover:text-lime">
                {label}
              </Link>
            ))}
          </div>
        </section>
      </div>
    </>
  );
}

function CheckRow({ href, children }: { href?: string; children: React.ReactNode }) {
  const cls = "group flex items-start gap-3 rounded-xl px-3 py-2.5";
  return href ? (
    <Link href={href} className={`${cls} transition hover:bg-white/[0.04]`}>
      {children}
    </Link>
  ) : (
    <div className={cls}>{children}</div>
  );
}

/** Last 14 days of orders as bars, with paid revenue. Built from real orders only. */
function OrdersChart({ days }: { days: DayTotal[] }) {
  const max = Math.max(1, ...days.map((d) => d.orders));
  const totalOrders = days.reduce((a, d) => a + d.orders, 0);
  const totalPaid = days.reduce((a, d) => a + d.paidCents, 0);
  const label = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
  return (
    <section className="rounded-2xl border border-white/[0.07] bg-white/[0.02] p-5 sm:p-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-sans text-base font-extrabold tracking-normal">Orders, last 14 days</h2>
          <p className="mt-1 text-xs text-fg-3">
            {totalOrders} placed · {formatUsd(totalPaid)} paid
          </p>
        </div>
        <span className="flex items-center gap-3 text-[11px] text-fg-3">
          <span className="flex items-center gap-1.5"><span className="size-2 rounded-sm bg-lime" /> has paid revenue</span>
          <span className="flex items-center gap-1.5"><span className="size-2 rounded-sm bg-white/25" /> not paid yet</span>
        </span>
      </div>
      <div role="img" aria-label={`${totalOrders} orders in the last 14 days, ${formatUsd(totalPaid)} paid`} className="mt-5 flex h-40 items-end gap-1.5">
        {days.map((d) => (
          <div key={d.date} className="group relative flex h-full flex-1 flex-col justify-end" title={`${label(d.date)}: ${d.orders} order(s), ${formatUsd(d.paidCents)} paid`}>
            <div
              className={`w-full rounded-md transition group-hover:brightness-125 ${d.orders === 0 ? "bg-white/[0.06]" : d.paidCents > 0 ? "bg-gradient-to-t from-lime/60 to-lime" : "bg-white/25"}`}
              style={{ height: d.orders === 0 ? "4px" : `${Math.max(8, (d.orders / max) * 100)}%` }}
            />
            {d.orders > 0 && <span className="pointer-events-none absolute -top-5 left-1/2 -translate-x-1/2 font-mono text-[10px] text-fg-2 opacity-0 transition group-hover:opacity-100">{d.orders}</span>}
          </div>
        ))}
      </div>
      <div className="mt-2 flex justify-between font-mono text-[10px] text-fg-3">
        <span>{label(days[0].date)}</span>
        <span>{label(days[Math.floor(days.length / 2)].date)}</span>
        <span>Today</span>
      </div>
    </section>
  );
}
