"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { channelHref, channelIcons, channelLabels, enabledChannels } from "@/lib/contact";
import { useLastOrder } from "@/lib/client/store";
import { formatUsd } from "@/lib/money";
import { isOrderStatus, statusInfo, type OrderStatus } from "@/lib/orders/pricing";
import { cryptoStatusLabel } from "@/lib/payments/labels";
import { cryptoPayLinkAction, openLoginAction, trackOrderAction, type TrackResult } from "@/lib/store-actions";
import { useSettings } from "./settings-provider";
import { Icon } from "./ui";

const FLOW: OrderStatus[] = ["new", "awaiting_payment", "paid", "delivered"];

/** While a crypto payment is unsettled, the shown order refreshes itself this often. */
const REFRESH_MS = 30_000;

export function TrackForm() {
  const params = useSearchParams();
  const lastOrder = useLastOrder();
  const [state, setState] = useState<TrackResult | null>(null);
  const [email, setEmail] = useState("");
  const [pending, start] = useTransition();
  const order = state?.ok ? state.order : null;
  const orderParam = params.get("order") ?? "";
  const paid = params.get("paid");
  // Coming back from the payment page in the same browser: we already know the order's email.
  const known = lastOrder && lastOrder.id === orderParam ? lastOrder : null;

  const lookUp = (id: string, address: string) =>
    start(async () => {
      const r = await trackOrderAction(id, address).catch(() => ({ ok: false as const, error: "We couldn't reach the store. Check your connection and try again." }));
      setEmail(address);
      setState(r);
    });

  const autoRan = useRef(false);
  useEffect(() => {
    if (!known || autoRan.current) return;
    autoRan.current = true;
    lookUp(known.id, known.email);
  }, [known]);

  const orderId = order?.id;
  const watching = Boolean(order?.crypto && order.crypto.status !== "finished" && (order.status === "new" || order.status === "awaiting_payment"));
  useEffect(() => {
    if (!watching || !orderId) return;
    const timer = setInterval(async () => {
      if (document.hidden) return;
      const r = await trackOrderAction(orderId, email, true).catch(() => null);
      if (r?.ok) setState((prev) => (prev?.ok && prev.order.id === r.order.id ? r : prev));
    }, REFRESH_MS);
    return () => clearInterval(timer);
  }, [watching, orderId, email]);

  return (
    <div className="space-y-6">
      {paid === "crypto" && !order && (
        <p role="status" className="rounded-2xl border border-lime/30 bg-lime/[0.06] p-4 text-sm text-fg-2">
          <strong className="text-lime">Thanks for paying with crypto.</strong> The payment is confirmed on the blockchain automatically, which can take a few minutes. {known ? "Loading your order…" : "Enter your email below to see your order\u2019s status."}
        </p>
      )}
      {paid === "partial" && !order && (
        <p role="status" className="rounded-2xl border border-warn/40 bg-warn/[0.08] p-4 text-sm text-fg-2">
          <strong className="text-warn">Less than the full amount arrived.</strong> Your order is saved and nothing is lost. {known ? "Loading your order…" : "Enter your email below to see what we received and what to do next."}
        </p>
      )}
      <form
        key={known?.id ?? "manual"}
        onSubmit={(e) => {
          e.preventDefault();
          const data = new FormData(e.currentTarget);
          lookUp(String(data.get("order") ?? ""), String(data.get("email") ?? ""));
        }}
        className="card grid gap-4 p-6 sm:grid-cols-[1fr_1fr_auto] sm:items-end"
      >
        <div>
          <label htmlFor="t-order" className="text-sm font-semibold">
            Order number
          </label>
          <input id="t-order" name="order" required defaultValue={orderParam} placeholder="SS-7Q4K2" autoComplete="off" className="field mt-2 font-mono uppercase" />
        </div>
        <div>
          <label htmlFor="t-email" className="text-sm font-semibold">
            Email used for the order
          </label>
          <input id="t-email" name="email" type="email" required defaultValue={known?.email} autoComplete="email" className="field mt-2" />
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

      {order && <OrderStatusCard order={order} email={email} justPaid={paid === "crypto" || paid === "partial"} />}
    </div>
  );
}

type TrackedOrder = Extract<TrackResult, { ok: true }>["order"];

function OrderStatusCard({ order, email, justPaid }: { order: TrackedOrder; email: string; justPaid: boolean }) {
  const status = isOrderStatus(order.status) ? order.status : "new";
  // For an unpaid crypto order the default "we'll send a payment link" wording doesn't apply.
  const info = order.crypto && status === "new" ? { ...statusInfo.new, label: "Waiting for payment", detail: "Your order is saved. We start as soon as the full payment is confirmed." } : statusInfo[status];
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

      {order.crypto && <CryptoStatus order={order} crypto={order.crypto} email={email} justPaid={justPaid} />}

      {order.hasLogin && <NewLogin orderId={order.id} email={email} />}

      {!stopped && (
        <ol className="grid grid-cols-4 gap-2 px-6 pt-6">
          {FLOW.map((s, i) => (
            <li key={s} className="grid gap-2">
              <span className={`h-1.5 rounded-full ${i <= step ? "bg-lime" : "bg-edge"}`} />
              <span className={`text-[11px] font-semibold sm:text-xs ${i <= step ? "text-fg" : "text-fg-3"}`}>{s === "new" ? "Order placed" : statusInfo[s].label}</span>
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

/** The login of a new ready account, fetched only when the customer asks for it. */
function NewLogin({ orderId, email }: { orderId: string; email: string }) {
  const [text, setText] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [pending, start] = useTransition();
  return (
    <div className="border-b border-edge bg-lime/[0.06] p-6">
      <p className="font-semibold">Your new account is ready</p>
      <p className="mt-1 max-w-xl text-sm text-fg-2">Save the login somewhere safe, and don&apos;t share it. It stays on this page for 30 days.</p>
      {text !== null && <pre className="mt-3 rounded-xl border border-edge bg-panel-2 p-4 font-mono text-sm break-words whitespace-pre-wrap">{text}</pre>}
      {error && (
        <p role="alert" className="mt-2 text-sm text-bad">
          {error}
        </p>
      )}
      <button
        type="button"
        disabled={pending}
        className="btn btn-primary mt-3"
        onClick={() => {
          if (text !== null) {
            navigator.clipboard.writeText(text).then(
              () => {
                setCopied(true);
                setTimeout(() => setCopied(false), 2000);
              },
              () => undefined,
            );
            return;
          }
          start(async () => {
            setError(null);
            const r = await openLoginAction(orderId, email).catch(() => ({ ok: false as const, error: "We couldn't reach the store. Try again." }));
            if (r.ok) setText(r.text);
            else setError(r.error);
          });
        }}
      >
        {pending ? "Opening…" : text === null ? "Show my login" : copied ? "Copied ✓" : "Copy login"}
      </button>
    </div>
  );
}

/** Crypto payment state for crypto orders, with a fresh payment page while it's unpaid. */
function CryptoStatus({ order, crypto, email, justPaid }: { order: TrackedOrder; crypto: NonNullable<TrackedOrder["crypto"]>; email: string; justPaid: boolean }) {
  const settings = useSettings();
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const open = order.status === "new" || order.status === "awaiting_payment";
  const done = crypto.status === "finished";
  // Money arrived, but not (provably) all of it: a person has to settle it.
  const review = open && ["partially_paid", "mismatch", "redeposit"].includes(crypto.status);
  // Back from the payment page before its notification reached us.
  const waiting = open && justPaid && (crypto.status === "created" || crypto.status === "waiting");
  const label = waiting ? "Checking for your payment…" : (cryptoStatusLabel[crypto.status] ?? "Waiting for payment");
  const message = `Hi, my crypto payment for order ${order.id} (${formatUsd(order.totalCents)}) shows "${label}".${crypto.received ? ` Received: ${crypto.received}.` : ""} Can you help?`;
  return (
    <div className={`flex flex-wrap items-center justify-between gap-3 border-b border-edge p-6 ${done ? "bg-good/[0.06]" : review ? "bg-warn/[0.08]" : "bg-panel-2/40"}`}>
      <div>
        <p className="text-xs font-semibold tracking-wide text-fg-3 uppercase">Crypto payment</p>
        <p className={`mt-1 font-semibold ${done ? "text-good" : review ? "text-warn" : ""}`}>{label}</p>
        {review && (
          <>
            <p className="mt-2 max-w-xl text-sm leading-relaxed text-fg-2">
              {crypto.status === "partially_paid" && (
                <>
                  {crypto.received ? (
                    <>
                      We received <strong className="text-fg">{crypto.received}</strong>, which is less than the amount asked for this order.{" "}
                    </>
                  ) : (
                    "Less than the full amount arrived. "
                  )}
                  This often happens when a wallet or exchange takes its fee out of the amount sent.{" "}
                </>
              )}
              Your order is saved and nothing is lost. Message us and we&apos;ll sort it out with you. Please don&apos;t send another payment first.
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              {enabledChannels(settings).map((c) => (
                <a key={c} href={channelHref(settings, c, message, `Crypto payment for order ${order.id}`)} className="btn btn-ghost" {...(c === "email" ? {} : { target: "_blank", rel: "noopener noreferrer" })}>
                  <Icon name={channelIcons[c]} className="size-4 text-lime" />
                  {channelLabels[c]} us
                </a>
              ))}
            </div>
          </>
        )}
        {waiting && <p className="mt-1 text-sm text-fg-2">This can take a few minutes. The page updates by itself, so there&apos;s no need to pay again.</p>}
        {error && (
          <p role="alert" className="mt-1 text-sm text-bad">
            {error}
          </p>
        )}
      </div>
      {crypto.canPay && !waiting && (
        <button
          type="button"
          disabled={pending}
          className="btn btn-primary"
          onClick={() =>
            start(async () => {
              setError(null);
              const r = await cryptoPayLinkAction(order.id, email).catch(() => ({ ok: false as const, error: "We couldn't reach the store. Try again." }));
              if (r.ok) window.location.assign(r.url);
              else setError(r.error);
            })
          }
        >
          {pending ? "Opening…" : "Pay with crypto"}
        </button>
      )}
    </div>
  );
}
