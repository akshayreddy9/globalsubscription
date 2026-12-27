"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { Product } from "@/lib/catalog/logic";
import { clearCart, maxQtyFor, rememberOrder, setLineQty, useCart, useLastOrder, usePrefs } from "@/lib/client/store";
import { formatEstimate, formatUsd } from "@/lib/money";
import { buildOrderMessage, cartTotalCents, type ResolvedLine } from "@/lib/order-message";
import type { Channel } from "@/lib/contact";
import { accountSummaryAction, type AccountSummary } from "@/lib/account/actions";
import { placeOrderAction } from "@/lib/store-actions";
import { ChannelButtons, Field } from "./channels";
import { AvailabilityBadge, CurrencyNote, Price } from "./prefs";
import { useSettings } from "./settings-provider";
import { BulkNote, ContactNote, GuaranteeBadges, Icon, ProductArt } from "./ui";

/* ---------- Cart page ---------- */

export function CartView({ products, crypto = false, secureLogin = false }: { products: Product[]; crypto?: boolean; secureLogin?: boolean }) {
  const cart = useCart();
  const lastOrder = useLastOrder();
  const prefs = usePrefs();
  const settings = useSettings();
  const formRef = useRef<HTMLFormElement>(null);
  const [sent, setSent] = useState<{ orderId: string; totalCents: number; paid?: boolean; balanceCents?: number; cryptoError?: string } | null>(null);
  const [account, setAccount] = useState<AccountSummary | null>(null);
  const [paying, setPaying] = useState(false);
  const [cryptoBusy, setCryptoBusy] = useState(false);

  // Signed-in customers can pay from their balance; everyone else checks out as a guest.
  useEffect(() => {
    let live = true;
    accountSummaryAction()
      .then((a) => {
        if (!live) return;
        setAccount(a);
        const email = formRef.current?.elements.namedItem("email");
        if (a.signedIn && email instanceof HTMLInputElement && !email.value) email.value = a.email;
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, []);
  const [orderError, setOrderError] = useState<string | null>(null);

  const lines: (ResolvedLine & { full: Product })[] = cart.flatMap((l) => {
    const product = products.find((p) => p.slug === l.slug);
    const plan = product?.plans.find((p) => p.id === l.planId);
    return product && plan ? [{ product, plan, qty: l.qty, full: product }] : [];
  });
  const total = cartTotalCents(lines);
  const unavailable = lines.some((l) => !l.plan.inStock);
  // Services set up on an account, each with its own sign-in (gift cards and keys need none).
  const services = [...new Set(lines.filter((l) => maxQtyFor(l.plan) === 1).map((l) => l.product.title))];

  if (sent) {
    return (
      <div className="card mx-auto max-w-xl p-8 text-center">
        <span className="mx-auto grid size-14 place-items-center rounded-full bg-lime text-lime-ink">
          <Icon name="check" className="size-7" />
        </span>
        <h2 className="mt-5 text-2xl font-extrabold">{sent.paid ? "Paid from your balance" : sent.cryptoError ? "Order saved" : "Order request sent"}</h2>
        <p className="mt-3 text-fg-2">Your order number is</p>
        <p className="mt-1 font-mono text-3xl font-bold tracking-wider text-lime">{sent.orderId}</p>
        <p className="mt-3 text-sm text-fg-2">
          {sent.paid
            ? `${formatUsd(sent.totalCents)} was taken from your balance (${formatUsd(sent.balanceCents ?? 0)} left). Our team is activating it now — you can follow it on the tracking page or in your account.`
            : sent.cryptoError
              ? `${sent.cryptoError} Your order is saved, so nothing is lost — you can pay for it with crypto from the tracking page.`
              : `Total ${formatUsd(sent.totalCents)}. Our team will confirm availability and send you a secure payment link. Keep the number — you can check progress any time on the tracking page.`}
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link href={`/track-order?order=${encodeURIComponent(sent.orderId)}`} className="btn btn-ghost">
            Track this order
          </Link>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              clearCart();
              setSent(null);
            }}
          >
            Done — clear cart
          </button>
        </div>
      </div>
    );
  }

  if (lines.length === 0) {
    return (
      <div className="card mx-auto max-w-xl p-10 text-center">
        <span className="mx-auto grid size-14 place-items-center rounded-full bg-panel-2 text-fg-3">
          <Icon name="cart" className="size-7" />
        </span>
        <h2 className="mt-5 text-xl font-extrabold">Your cart is empty</h2>
        {lastOrder ? (
          <>
            <p className="mt-2 text-fg-2">
              Paid for order <span className="font-mono font-semibold text-fg">{lastOrder.id}</span> with crypto? Check whether your payment arrived.
            </p>
            <Link href={`/track-order?order=${encodeURIComponent(lastOrder.id)}`} className="btn btn-primary mt-6">
              Check payment status
            </Link>
          </>
        ) : (
          <>
            <p className="mt-2 text-fg-2">Browse subscriptions and add a plan to get started.</p>
            <Link href="/shop" className="btn btn-primary mt-6">
              Browse subscriptions
            </Link>
          </>
        )}
      </div>
    );
  }

  const cartInput = lines.map((l) => ({ slug: l.product.slug, planId: l.plan.id, qty: l.qty }));

  async function payFromBalance() {
    const form = formRef.current;
    if (!form || !form.reportValidity()) return;
    const data = new FormData(form);
    const get = (k: string) => String(data.get(k) ?? "").trim();
    const customer = { name: get("name"), email: get("email"), phone: get("phone") || undefined, note: get("note") || undefined, account: accountChoice(data) };
    setOrderError(null);
    setPaying(true);
    try {
      const result = await placeOrderAction({ lines: cartInput, channel: "email", customer, signIn: signInFields(data), payWithBalance: true }).catch(() => ({
        ok: false as const,
        error: "We couldn't reach the store. Check your connection and try again.",
      }));
      if (!result.ok) return setOrderError(result.error);
      setSent({ orderId: result.orderId, totalCents: result.totalCents, paid: true, balanceCents: result.balanceCents });
      clearCart();
      window.scrollTo({ top: 0, behavior: "smooth" });
    } finally {
      setPaying(false);
    }
  }

  async function payWithCrypto() {
    const form = formRef.current;
    if (!form || !form.reportValidity()) return;
    const data = new FormData(form);
    const get = (k: string) => String(data.get(k) ?? "").trim();
    const customer = { name: get("name"), email: get("email"), phone: get("phone") || undefined, note: get("note") || undefined, account: accountChoice(data) };
    setOrderError(null);
    setCryptoBusy(true);
    try {
      const result = await placeOrderAction({ lines: cartInput, channel: "email", customer, signIn: signInFields(data), payWithCrypto: true }).catch(() => ({
        ok: false as const,
        error: "We couldn't reach the store. Check your connection and try again.",
      }));
      if (!result.ok) return setOrderError(result.error);
      rememberOrder(result.orderId, customer.email);
      clearCart();
      if (result.payUrl) {
        // Off to the NOWPayments page; it sends the customer back to the tracking page afterwards.
        window.location.assign(result.payUrl);
        return;
      }
      setSent({ orderId: result.orderId, totalCents: result.totalCents, cryptoError: result.payError });
      window.scrollTo({ top: 0, behavior: "smooth" });
    } finally {
      setCryptoBusy(false);
    }
  }

  async function build(channel: Channel): Promise<string | null> {
    const data = new FormData(formRef.current!);
    const get = (k: string) => String(data.get(k) ?? "").trim();
    const customer = { name: get("name"), email: get("email"), phone: get("phone") || undefined, note: get("note") || undefined, account: accountChoice(data) };
    setOrderError(null);
    // The order is saved and re-priced on the server first; the message carries its number.
    const result = await placeOrderAction({ lines: cartInput, channel, customer, signIn: signInFields(data) }).catch(() => ({ ok: false as const, error: "We couldn't reach the store. Check your connection and try again." }));
    if (!result.ok) {
      setOrderError(result.error);
      return null;
    }
    setSent({ orderId: result.orderId, totalCents: result.totalCents });
    window.scrollTo({ top: 0, behavior: "smooth" });
    const rate = settings.rates[prefs.currency];
    return buildOrderMessage(lines, customer, prefs.currency !== "USD" ? formatEstimate(result.totalCents, prefs.currency, undefined, rate) : undefined, {
      id: result.orderId,
      discountCents: result.discountCents,
      totalCents: result.totalCents,
      coupon: result.coupon,
    });
  }

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_420px]">
      <div>
        <ul className="space-y-3">
          {lines.map((l) => (
            <li key={`${l.product.slug}-${l.plan.id}`} className="card flex gap-4 p-4">
              <ProductArt product={l.full} size="mini" />
              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <Link href={`/product/${l.product.slug}`} className="font-semibold hover:text-lime">
                      {l.product.title}
                    </Link>
                    <p className="text-sm text-fg-2">{l.plan.label}</p>
                  </div>
                  <Price cents={l.plan.priceCents * l.qty} className="font-mono font-semibold" />
                </div>
                <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                  {maxQtyFor(l.plan) > 1 ? (
                    <div className="flex items-center rounded-full border border-edge-2" role="group" aria-label={`Quantity for ${l.product.title}`}>
                      <button type="button" aria-label="Decrease quantity" className="grid size-9 place-items-center text-fg-2 hover:text-fg" onClick={() => setLineQty(l.product.slug, l.plan.id, l.qty - 1)}>
                        −
                      </button>
                      <span className="w-8 text-center font-mono text-sm" aria-live="polite">
                        {l.qty}
                      </span>
                      <button
                        type="button"
                        aria-label="Increase quantity"
                        disabled={l.qty >= maxQtyFor(l.plan)}
                        className="grid size-9 place-items-center text-fg-2 hover:text-fg disabled:opacity-30"
                        onClick={() => setLineQty(l.product.slug, l.plan.id, l.qty + 1, maxQtyFor(l.plan))}
                      >
                        +
                      </button>
                    </div>
                  ) : (
                    <span className="chip">
                      <Icon name="key" className="size-3.5 text-lime" /> For your own account
                    </span>
                  )}
                  <div className="flex items-center gap-4">
                    <AvailabilityBadge availability={l.full.availability} />
                    <button type="button" className="text-sm text-fg-3 hover:text-bad" onClick={() => setLineQty(l.product.slug, l.plan.id, 0)}>
                      Remove
                    </button>
                  </div>
                </div>
                {!l.plan.inStock && <p className="mt-2 text-sm text-bad">This plan is out of stock — remove it to continue.</p>}
              </div>
            </li>
          ))}
        </ul>
        <BulkNote className="mt-4" />
      </div>

      <aside className="lg:sticky lg:top-32 lg:self-start">
        <form ref={formRef} onSubmit={(e) => e.preventDefault()} className="card space-y-4 p-6">
          <h2 className="text-lg font-extrabold">Order summary</h2>
          <div className="flex items-end justify-between border-b border-edge pb-4">
            <span className="text-fg-2">Total</span>
            <span className="text-right">
              <Price cents={total} className="font-display text-3xl font-bold" />
            </span>
          </div>
          <CurrencyNote cents={total} />
          <Field label="Your name" name="name" required autoComplete="name" />
          <Field label="Email for delivery" name="email" type="email" required autoComplete="email" />
          <Field label="WhatsApp / phone (optional)" name="phone" type="tel" autoComplete="tel" />
          <AccountChoice secureLogin={secureLogin} services={services} />
          <div>
            <label htmlFor="f-note" className="text-sm font-semibold">
              Note (optional)
            </label>
            <textarea id="f-note" name="note" rows={2} maxLength={500} className="field mt-2 h-auto py-3" />
          </div>
          {unavailable ? (
            <p className="rounded-xl bg-bad/10 p-3 text-sm text-bad">Remove out-of-stock items to place your order.</p>
          ) : (
            <>
              <BalanceOption account={account} totalCents={total} paying={paying} onPay={payFromBalance} />
              {crypto ? (
                <>
                  <CryptoOption totalCents={total} busy={cryptoBusy} onPay={payWithCrypto} />
                  <ContactNote icon="chat" title="Can't pay with crypto?" text="Contact support to ask about other ways to pay." />
                </>
              ) : (
                // Only while crypto is switched off, so the store can still take orders.
                <div className="grid gap-2">
                  <p className="text-sm text-fg-2">Send us your order. Our team confirms it and replies with a secure payment link.</p>
                  <ChannelButtons formRef={formRef} build={build} subject={`New order — ${settings.name}`} />
                </div>
              )}
            </>
          )}
          {orderError && (
            <p role="alert" className="rounded-xl bg-bad/10 p-3 text-sm text-bad">
              {orderError}
            </p>
          )}
          <p className="flex gap-2 text-xs leading-relaxed text-fg-3">
            <Icon name="lock" className="size-4 shrink-0" />
            {secureLogin ? "Account passwords go only in the encrypted fields above — never in the note or in chat messages." : "Never put a password in the note — our team arranges sign-in with you privately."}
          </p>
          <GuaranteeBadges />
        </form>
      </aside>
    </div>
  );
}

/** Everything typed into the sign-in boxes: one entry per box, with the service it is for (empty when one box covers all). */
function signInBoxes(data: FormData) {
  const get = (k: string) => String(data.get(k) ?? "").trim();
  return data.getAll("signInFor").map((service, i) => ({ service: String(service), login: get(`accountEmail-${i}`), password: get(`accountPassword-${i}`), backupCode: get(`backupCode-${i}`) }));
}

/** The checkout's "set up on" answer, as one line for the order. */
function accountChoice(data: FormData): string {
  if (data.get("setup") === "new") return "New ready account (we create one)";
  return `Own account: ${signInBoxes(data).map((b) => (b.service ? `${b.service}: ${b.login}` : b.login)).join("; ")}`;
}

/**
 * Sign-in details for the server only. They go to placeOrderAction, which seals them, and are
 * never added to the customer object, so they can't end up in the WhatsApp/Telegram/email message.
 */
function signInFields(data: FormData): { service?: string; login: string; password: string; backupCode?: string }[] | undefined {
  const boxes = signInBoxes(data);
  if (data.get("setup") === "new" || !boxes.length || boxes.some((b) => !b.password)) return undefined;
  return boxes.map((b) => ({ ...b, service: b.service || undefined, backupCode: b.backupCode || undefined }));
}

/**
 * Which account the team activates the plan on: the customer's own or a brand-new ready account.
 * With `secureLogin` (encryption configured on the server) we ask for the sign-in here — email,
 * password and a 2-step-verification backup code — so the team can sign in without an OTP.
 * Without it, only the email is asked and the sign-in is arranged in chat.
 * With several `services` in the cart, each gets its own sign-in unless one covers them all.
 */
function AccountChoice({ secureLogin, services }: { secureLogin: boolean; services: string[] }) {
  const [mode, setMode] = useState<"own" | "new">("own");
  const [sameForAll, setSameForAll] = useState(false);
  const several = services.length > 1;
  // "" is a box that isn't tied to one service.
  const boxes = several && !sameForAll ? services : [""];
  const option = (value: "own" | "new", title: string, body: string) => (
    <label
      className={`flex cursor-pointer gap-3 rounded-2xl border p-3.5 transition has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-lime ${mode === value ? "border-lime bg-lime/[0.07]" : "border-edge bg-panel-2 hover:border-edge-2"}`}
    >
      <input type="radio" name="setup" value={value} checked={mode === value} onChange={() => setMode(value)} className="mt-1 accent-[var(--color-lime)]" />
      <span>
        <span className="block text-sm font-semibold">{title}</span>
        <span className="block text-xs leading-relaxed text-fg-3">{body}</span>
      </span>
    </label>
  );
  return (
    <fieldset className="grid gap-2.5">
      <legend className="mb-2 text-sm font-semibold">
        Where should we activate it?<span className="text-lime"> *</span>
      </legend>
      {option("own", "On my own account", "We sign in once, turn the plan on and sign out. Your history and settings stay.")}
      {mode === "own" && (
        <div className="grid gap-4 pl-1">
          {several && (
            <label className="flex cursor-pointer items-start gap-2.5 text-sm text-fg-2">
              <input type="checkbox" checked={sameForAll} onChange={(e) => setSameForAll(e.target.checked)} className="mt-1 accent-[var(--color-lime)]" />
              I use the same sign-in for all {services.length} services
            </label>
          )}
          {boxes.map((service, i) => (
            <SignInBox key={service} index={i} service={service} secureLogin={secureLogin} />
          ))}
          {secureLogin ? (
            <div>
              <p className="text-xs leading-relaxed text-fg-3">
                A backup code lets us sign in without sending you an OTP. For Google: myaccount.google.com → Security → 2-Step Verification → Backup codes. Give us one unused code.
              </p>
              <p className="mt-3 flex gap-2 rounded-xl border border-lime/25 bg-lime/[0.06] p-3 text-xs leading-relaxed text-fg-2">
                <Icon name="lock" className="size-4 shrink-0 text-lime" />
                <span>
                  Encrypted as soon as you send it, seen only by our team, and deleted when your order is done (7 days at most). <strong className="text-fg">Change your password after we finish.</strong>
                </span>
              </p>
            </div>
          ) : (
            <p className="text-xs text-fg-3">We&apos;ll ask for the sign-in privately in chat after payment.</p>
          )}
        </div>
      )}
      {option("new", "Give me a new ready account", "Best if your account has extra security or you'd rather not share it. We create a fresh account with the plan already active.")}
    </fieldset>
  );
}

/** One sign-in: for a single service of the order (`service`), or for the whole order. */
function SignInBox({ index, service, secureLogin }: { index: number; service: string; secureLogin: boolean }) {
  const [show, setShow] = useState(false);
  const id = (field: string) => `f-${field}-${index}`;
  return (
    <div role="group" aria-label={service ? `Sign-in for ${service}` : "Sign-in"} className={service ? "rounded-2xl border border-edge p-4" : undefined}>
      <input type="hidden" name="signInFor" value={service} />
      {service && <p className="mb-3 text-sm font-extrabold">{service}</p>}
      <label htmlFor={id("accountEmail")} className="text-sm font-semibold">
        Email or phone you sign in with<span className="text-lime"> *</span>
      </label>
      <input id={id("accountEmail")} name={`accountEmail-${index}`} required minLength={3} maxLength={120} autoComplete="off" placeholder="e.g. yourname@gmail.com" className="field mt-2" />
      {secureLogin && (
        <>
          <label htmlFor={id("accountPassword")} className="mt-4 block text-sm font-semibold">
            Account password<span className="text-lime"> *</span>
          </label>
          <div className="relative mt-2">
            <input id={id("accountPassword")} name={`accountPassword-${index}`} type={show ? "text" : "password"} required maxLength={200} autoComplete="off" spellCheck={false} className="field pr-16" />
            <button type="button" onClick={() => setShow((v) => !v)} className="absolute inset-y-0 right-3 my-auto h-7 rounded-lg px-2 text-xs font-semibold text-fg-2 hover:text-lime">
              {show ? "Hide" : "Show"}
            </button>
          </div>
          <label htmlFor={id("backupCode")} className="mt-4 block text-sm font-semibold">
            Backup code <span className="font-normal text-fg-3">(if the account has 2-step verification)</span>
          </label>
          <input id={id("backupCode")} name={`backupCode-${index}`} maxLength={120} autoComplete="off" spellCheck={false} placeholder="e.g. 1234 5678" className="field mt-2 font-mono" />
        </>
      )}
    </div>
  );
}

/** Automatic crypto checkout through NOWPayments' hosted payment page. */
function CryptoOption({ totalCents, busy, onPay }: { totalCents: number; busy: boolean; onPay: () => void }) {
  return (
    <div className="grid gap-2 rounded-2xl border border-edge p-4">
      <button type="button" disabled={busy} onClick={onPay} className="btn btn-primary w-full">
        {busy ? "Opening payment page…" : `Pay ${formatUsd(totalCents)} with crypto`}
      </button>
      <p className="text-xs text-fg-3">USDT, BTC, ETH and many more. Confirmed automatically — your order is marked paid as soon as the payment clears. Make sure the full amount shown arrives: some wallets and exchanges take their fee out of what you send.</p>
    </div>
  );
}

/** "Pay from balance" for signed-in customers; a quiet sign-in link for everyone else. */
function BalanceOption({ account, totalCents, paying, onPay }: { account: AccountSummary | null; totalCents: number; paying: boolean; onPay: () => void }) {
  if (!account) return null;
  if (!account.signedIn) {
    return (
      <p className="text-xs text-fg-3">
        Have an account balance?{" "}
        <Link href="/account" className="font-semibold text-lime hover:underline">
          Sign in
        </Link>{" "}
        to pay with it. Not required to order.
      </p>
    );
  }
  const enough = account.hasBalance && account.balanceActive && account.balanceCents >= totalCents;
  return (
    <div className="grid gap-2 rounded-2xl border border-edge p-4">
      <p className="flex items-center justify-between gap-3 text-sm">
        <span className="text-fg-2">Your balance</span>
        <span className="font-mono font-semibold">{formatUsd(account.balanceCents)}</span>
      </p>
      {enough ? (
        <>
          <button type="button" disabled={paying} onClick={onPay} className="btn btn-primary w-full">
            {paying ? "Paying…" : `Pay ${formatUsd(totalCents)} from balance`}
          </button>
          <p className="text-xs text-fg-3">Paid instantly, or pay another way below.</p>
        </>
      ) : (
        <p className="text-xs text-fg-3">
          {account.hasBalance && !account.balanceActive ? "Your balance is paused — please message us. " : "Not enough balance for this order. "}
          <Link href="/account" className="font-semibold text-lime hover:underline">
            Add balance
          </Link>{" "}
          or pay another way below.
        </p>
      )}
    </div>
  );
}
