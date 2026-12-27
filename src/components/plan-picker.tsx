"use client";

import Link from "next/link";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { officialPriceCents, perMonthCents, savingPercent, type Product } from "@/lib/catalog/logic";
import { addToCart, maxQtyFor } from "@/lib/client/store";
import { useCartCount } from "./cart-button";
import { AvailabilityBadge, CurrencyNote, DealPrice, Price } from "./prefs";
import { RestockForm } from "./request-form";
import { Icon, ProductArt } from "./ui";

/* ---------- Product page plan selector ---------- */

export function PlanPicker({ product }: { product: Product }) {
  const router = useRouter();
  const [planId, setPlanId] = useState(product.plans.find((p) => p.inStock)?.id ?? product.plans[0].id);
  const [added, setAdded] = useState(false);
  const [toast, setToast] = useState(false);
  const actionsRef = useRef<HTMLDivElement>(null);
  const actionsVisible = useInView(actionsRef);
  const plan = product.plans.find((p) => p.id === planId)!;
  const blocked = !plan.inStock;
  const max = maxQtyFor(plan);

  function add() {
    addToCart(product.slug, plan.id, 1, max);
    setAdded(true);
    setToast(true);
    window.setTimeout(() => setAdded(false), 2500);
  }
  function buyNow() {
    addToCart(product.slug, plan.id, 1, max);
    router.push("/cart");
  }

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
                } ${p.inStock ? "" : active ? "" : "opacity-60"}`}
              >
                {/* Out-of-stock plans stay selectable so shoppers can ask to be told when they're back. */}
                <input type="radio" name="plan" value={p.id} checked={active} onChange={() => setPlanId(p.id)} className="sr-only" />
                {saving && <span className="absolute -top-2.5 right-3 rounded-full bg-coral px-2 py-0.5 text-[11px] font-bold text-night">Save {saving}%</span>}
                <span className="text-sm font-bold">{p.label}</span>
                <DealPrice cents={p.priceCents} officialCents={officialPriceCents(product, p)} className="mt-1" />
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
        {officialPriceCents(product, plan) && (
          <p className="text-right text-xs text-fg-3">
            Official price <Price cents={officialPriceCents(product, plan)!} className="font-mono line-through decoration-coral/70 decoration-2" />
            <br />
            <span className="mt-1 inline-block rounded-full bg-lime/15 px-2.5 py-1 text-xs font-bold text-lime">
              You save <Price cents={officialPriceCents(product, plan)! - plan.priceCents} /> ({savingPercent(product, plan)}%)
            </span>
          </p>
        )}
      </div>
      <div className="mt-2">
        <CurrencyNote cents={plan.priceCents} />
      </div>

      <div className="mt-5 empty:hidden">
        <AvailabilityBadge availability={product.availability} />
      </div>

      {plan.inStock ? (
        <div ref={actionsRef} className="mt-5 grid grid-cols-2 gap-2.5">
          <button type="button" disabled={blocked} onClick={add} className="btn btn-ghost h-12 px-3 whitespace-nowrap">
            <Icon name={added ? "check" : "cart"} className="size-4" />
            {added ? "Added" : "Add to cart"}
          </button>
          <button type="button" disabled={blocked} onClick={buyNow} className="btn btn-primary h-12 px-3 whitespace-nowrap">
            Buy now
            <Icon name="arrow" className="size-4" />
          </button>
        </div>
      ) : (
        <div ref={actionsRef} className="mt-5">
          <RestockForm key={plan.id} slug={product.slug} title={`${product.title} — ${plan.label}`} />
        </div>
      )}

      {/* Sticky buy bar, shown whenever the main buttons are out of view. */}
      <BuyBar visible={!actionsVisible && !toast} title={product.title} planLabel={plan.label} cents={plan.priceCents} disabled={blocked} onBuy={buyNow} />

      {toast && <AddedPanel product={product} planLabel={plan.label} cents={plan.priceCents} onClose={() => setToast(false)} />}
    </div>
  );
}

/** True while the element is on screen. Starts true so server and first client render match. */
function useInView(ref: React.RefObject<HTMLElement | null>): boolean {
  const [inView, setInView] = useState(true);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting), { rootMargin: "0px 0px -40px 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, [ref]);
  return inView;
}

function BuyBar({ visible, title, planLabel, cents, disabled, onBuy }: { visible: boolean; title: string; planLabel: string; cents: number; disabled: boolean; onBuy: () => void }) {
  // Lets the floating chat button move up while the bar is showing.
  useEffect(() => {
    if (visible) document.body.dataset.buybar = "on";
    else delete document.body.dataset.buybar;
    return () => {
      delete document.body.dataset.buybar;
    };
  }, [visible]);

  return (
    <div
      aria-hidden={!visible}
      className={`fixed inset-x-0 bottom-0 z-40 border-t border-edge bg-night/95 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur-xl transition-transform duration-200 ${visible ? "translate-y-0" : "pointer-events-none translate-y-full"}`}
    >
      <div className="mx-auto flex max-w-[1176px] items-center gap-3">
        <div className="min-w-0 flex-1">
          <p className="truncate text-xs text-fg-3">
            {title} · {planLabel}
          </p>
          <Price cents={cents} className="font-display text-lg font-bold" />
        </div>
        <button type="button" tabIndex={visible ? 0 : -1} disabled={disabled} onClick={onBuy} className="btn btn-primary h-11 px-6">
          Buy now <Icon name="arrow" className="size-4" />
        </button>
      </div>
    </div>
  );
}

/** Confirms an add-to-cart and offers the two obvious next steps. */
function AddedPanel({ product, planLabel, cents, onClose }: { product: Product; planLabel: string; cents: number; onClose: () => void }) {
  const count = useCartCount();
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  // Rendered into <body>: the sticky plan column is its own stacking context, which would
  // otherwise let the floating chat button sit on top of this panel.
  return createPortal(
    <div role="status" aria-live="polite" className="fixed inset-x-3 bottom-3 z-50 sm:inset-x-auto sm:right-5 sm:bottom-5 sm:w-96">
      <div className="card animate-[rise_.2s_ease-out] border-edge-2 bg-panel-2 p-4 shadow-2xl shadow-black/60">
        <div className="flex items-start gap-3">
          <ProductArt product={product} size="mini" />
          <div className="min-w-0 flex-1">
            <p className="flex items-center gap-1.5 text-sm font-semibold text-good">
              <Icon name="check" className="size-4" /> Added to cart
            </p>
            <p className="truncate text-sm">
              {product.title} · {planLabel}
            </p>
            <Price cents={cents} className="font-mono text-sm text-fg-2" />
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="rounded-full p-1 text-fg-3 hover:text-fg">
            <Icon name="x" className="size-4" />
          </button>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-2">
          <button type="button" onClick={onClose} className="btn btn-ghost h-10">
            Keep shopping
          </button>
          <Link href="/cart" className="btn btn-primary h-10">
            Checkout ({count})
          </Link>
        </div>
      </div>
    </div>,
    document.body,
  );
}
