"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { countryName } from "@/config/countries";
import { site } from "@/config/site";
import { perMonthCents, savingPercent, type Product } from "@/lib/catalog";
import { addToCart, clearCart, MAX_QTY, setLineQty, useCart, usePrefs } from "@/lib/client/store";
import { formatEstimate } from "@/lib/money";
import { buildOrderMessage, cartTotalCents, type ResolvedLine } from "@/lib/order-message";
import { ChannelButtons, Field } from "./channels";
import { AvailabilityBadge, CurrencyNote, Price, useAvailableHere } from "./prefs";
import { Icon, ProductArt } from "./ui";

export function CartButton() {
  const count = useCart().reduce((n, l) => n + l.qty, 0);
  return (
    <Link href="/cart" className="relative grid size-10 place-items-center rounded-full border border-edge bg-panel hover:border-edge-2" aria-label={`Cart, ${count} items`}>
      <Icon name="cart" className="size-5" />
      {count > 0 && <span className="absolute -top-1 -right-1 grid min-w-5 place-items-center rounded-full bg-lime px-1 text-[11px] font-bold text-lime-ink">{count}</span>}
    </Link>
  );
}

/* ---------- Product page plan selector ---------- */

export function PlanPicker({ product }: { product: Product }) {
  const router = useRouter();
  const [planId, setPlanId] = useState(product.plans.find((p) => p.inStock)?.id ?? product.plans[0].id);
  const [added, setAdded] = useState(false);
  const plan = product.plans.find((p) => p.id === planId)!;
  const here = useAvailableHere(product.availability);
  const blocked = !plan.inStock || here === false;

  return (
    <div>
      <fieldset>
        <legend className="mb-3 text-sm font-semibold text-fg-2">Choose your plan</legend>
        <div className="grid grid-cols-2 gap-2.5">
          {product.plans.map((p) => {
            const saving = savingPercent(product, p);
            const monthly = perMonthCents(p);
            const active = p.id === planId;
            return (
              <label
                key={p.id}
                className={`relative flex cursor-pointer flex-col rounded-2xl border p-4 transition has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-lime ${
                  active ? "border-lime bg-lime/[0.07]" : "border-edge bg-panel-2 hover:border-edge-2"
                } ${p.inStock ? "" : "cursor-not-allowed opacity-50"}`}
              >
                <input type="radio" name="plan" value={p.id} checked={active} disabled={!p.inStock} onChange={() => setPlanId(p.id)} className="sr-only" />
                {saving && <span className="absolute -top-2.5 right-3 rounded-full bg-coral px-2 py-0.5 text-[11px] font-bold text-night">Save {saving}%</span>}
                <span className="text-sm font-bold">{p.label}</span>
                <Price cents={p.priceCents} className="mt-1 font-mono text-lg font-semibold" />
                {monthly && p.months! > 1 && (
                  <span className="text-xs text-fg-3">
                    <Price cents={monthly} />/mo
                  </span>
                )}
                {!p.inStock && <span className="mt-1 text-xs font-semibold text-bad">Out of stock</span>}
              </label>
            );
          })}
        </div>
      </fieldset>

      <div className="mt-6 flex items-end justify-between gap-4 border-t border-edge pt-5">
        <div>
          <p className="text-sm text-fg-3">Total</p>
          <Price cents={plan.priceCents} className="font-display text-3xl font-bold" />
        </div>
        {product.officialMonthlyCents && plan.months && (
          <p className="text-right text-xs text-fg-3">
            Official price {formatEstimate(product.officialMonthlyCents * plan.months, "USD", "en-US")}
            <br />
            for {plan.label} (US list price)
          </p>
        )}
      </div>
      <div className="mt-2">
        <CurrencyNote cents={plan.priceCents} />
      </div>

      <div className="mt-5">
        <AvailabilityBadge availability={product.availability} compact />
      </div>

      <div className="mt-5 grid grid-cols-2 gap-2.5">
        <button
          type="button"
          disabled={blocked}
          onClick={() => {
            addToCart(product.slug, plan.id);
            setAdded(true);
            window.setTimeout(() => setAdded(false), 2500);
          }}
          className="btn btn-ghost h-12"
        >
          <Icon name={added ? "check" : "cart"} className="size-4" />
          {added ? "Added" : "Add to cart"}
        </button>
        <button
          type="button"
          disabled={blocked}
          onClick={() => {
            addToCart(product.slug, plan.id);
            router.push("/cart");
          }}
          className="btn btn-primary h-12"
        >
          Buy now
          <Icon name="arrow" className="size-4" />
        </button>
      </div>
      {here === false && <p className="mt-3 text-sm text-bad">This service doesn&apos;t work in your selected country, so it can&apos;t be ordered for it.</p>}
    </div>
  );
}

/* ---------- Cart page ---------- */

export function CartView({ products }: { products: Product[] }) {
  const cart = useCart();
  const prefs = usePrefs();
  const formRef = useRef<HTMLFormElement>(null);
  const [sent, setSent] = useState(false);

  const lines: (ResolvedLine & { full: Product })[] = cart.flatMap((l) => {
    const product = products.find((p) => p.slug === l.slug);
    const plan = product?.plans.find((p) => p.id === l.planId);
    return product && plan ? [{ product, plan, qty: l.qty, full: product }] : [];
  });
  const total = cartTotalCents(lines);
  const unavailable = lines.some((l) => !l.plan.inStock);

  if (sent) {
    return (
      <div className="card mx-auto max-w-xl p-8 text-center">
        <span className="mx-auto grid size-14 place-items-center rounded-full bg-lime text-lime-ink">
          <Icon name="check" className="size-7" />
        </span>
        <h2 className="mt-5 text-2xl font-semibold">Order request sent</h2>
        <p className="mt-3 text-fg-2">Our team will confirm availability and send you a secure payment link. Delivery starts as soon as payment is confirmed.</p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <button type="button" className="btn btn-ghost" onClick={() => setSent(false)}>
            Back to cart
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              clearCart();
              setSent(false);
            }}
          >
            Clear cart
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
        <h2 className="mt-5 text-xl font-semibold">Your cart is empty</h2>
        <p className="mt-2 text-fg-2">Browse subscriptions and add a plan to get started.</p>
        <Link href="/shop" className="btn btn-primary mt-6">
          Browse subscriptions
        </Link>
      </div>
    );
  }

  function build(): string | null {
    const data = new FormData(formRef.current!);
    const get = (k: string) => String(data.get(k) ?? "").trim();
    return buildOrderMessage(
      lines,
      { name: get("name"), email: get("email"), phone: get("phone") || undefined, note: get("note") || undefined, country: prefs.country ? countryName(prefs.country) : undefined },
      prefs.currency !== "USD" ? formatEstimate(total, prefs.currency) : undefined,
    );
  }

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_420px]">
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
                <div className="flex items-center rounded-full border border-edge-2" role="group" aria-label={`Quantity for ${l.product.title}`}>
                  <button type="button" aria-label="Decrease quantity" className="grid size-9 place-items-center text-fg-2 hover:text-fg" onClick={() => setLineQty(l.product.slug, l.plan.id, l.qty - 1)}>
                    −
                  </button>
                  <span className="w-8 text-center font-mono text-sm" aria-live="polite">
                    {l.qty}
                  </span>
                  <button type="button" aria-label="Increase quantity" disabled={l.qty >= MAX_QTY} className="grid size-9 place-items-center text-fg-2 hover:text-fg disabled:opacity-30" onClick={() => setLineQty(l.product.slug, l.plan.id, l.qty + 1)}>
                    +
                  </button>
                </div>
                <div className="flex items-center gap-4">
                  <AvailabilityBadge availability={l.full.availability} compact />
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

      <aside className="lg:sticky lg:top-32 lg:self-start">
        <form ref={formRef} onSubmit={(e) => e.preventDefault()} className="card space-y-4 p-6">
          <h2 className="text-lg font-semibold">Order summary</h2>
          <div className="flex items-end justify-between border-b border-edge pb-4">
            <span className="text-fg-2">Total</span>
            <Price cents={total} className="font-display text-3xl font-bold" />
          </div>
          <CurrencyNote cents={total} />
          <Field label="Your name" name="name" required autoComplete="name" />
          <Field label="Email for delivery" name="email" type="email" required autoComplete="email" />
          <Field label="WhatsApp / phone (optional)" name="phone" type="tel" autoComplete="tel" />
          <div>
            <label htmlFor="f-note" className="text-sm font-semibold">
              Note (optional)
            </label>
            <textarea id="f-note" name="note" rows={2} maxLength={500} className="field mt-2 h-auto py-3" />
          </div>
          {unavailable ? (
            <p className="rounded-xl bg-bad/10 p-3 text-sm text-bad">Remove out-of-stock items to place your order.</p>
          ) : (
            <ChannelButtons formRef={formRef} build={build} subject={`New order — ${site.name}`} onSent={() => setSent(true)} />
          )}
          <p className="flex gap-2 text-xs leading-relaxed text-fg-3">
            <Icon name="lock" className="size-4 shrink-0" />
            Your order is sent to our team, who confirm it and reply with a secure payment link. We never ask for your account passwords.
          </p>
        </form>
      </aside>
    </div>
  );
}
