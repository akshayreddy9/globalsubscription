"use client";

import { useSyncExternalStore } from "react";
import { isCurrencyCode, type CurrencyCode } from "@/config/currencies";

/*
 * Per-visitor state kept in localStorage: chosen display currency and the cart.
 * Prices show in USD (the checkout currency) until the visitor picks another; the server always
 * renders USD and the browser takes over after
 * hydration. Storage access is wrapped because it can throw in private modes.
 */

export interface Prefs {
  currency: CurrencyCode;
}

export interface CartLine {
  slug: string;
  planId: string;
  qty: number;
}

/** The crypto order just sent to the payment page, so its status shows without retyping anything. */
export interface LastOrder {
  id: string;
  email: string;
  at: number;
}

const LAST_ORDER_HOURS = 24;

const PREFS_KEY = "nk:prefs";
const CART_KEY = "nk:cart";
const LAST_ORDER_KEY = "nk:last-order";
const SERVER_PREFS: Prefs = { currency: "USD" };
const EMPTY_CART: CartLine[] = [];

const listeners = new Set<() => void>();
let prefsCache: Prefs | null = null;
let cartCache: CartLine[] | null = null;
let lastOrderCache: LastOrder | null | undefined;

function read<T>(key: string): unknown {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function write(key: string, value: unknown) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage unavailable — state still lives in memory for this visit */
  }
}

function emit() {
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  const onStorage = (e: StorageEvent) => {
    if (e.key === PREFS_KEY) prefsCache = null;
    if (e.key === CART_KEY) cartCache = null;
    if (e.key === LAST_ORDER_KEY) lastOrderCache = undefined;
    listener();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

function loadPrefs(): Prefs {
  if (prefsCache) return prefsCache;
  const saved = read<Prefs>(PREFS_KEY) as Partial<Prefs> | null;
  prefsCache = saved && isCurrencyCode(saved.currency) ? { currency: saved.currency } : SERVER_PREFS;
  return prefsCache;
}

function loadCart(): CartLine[] {
  if (cartCache) return cartCache;
  const saved = read<CartLine[]>(CART_KEY);
  cartCache = Array.isArray(saved)
    ? saved.filter((l): l is CartLine => typeof l?.slug === "string" && typeof l?.planId === "string" && Number.isInteger(l?.qty) && l.qty > 0)
    : EMPTY_CART;
  return cartCache;
}

export function usePrefs(): Prefs {
  return useSyncExternalStore(subscribe, loadPrefs, () => SERVER_PREFS);
}

export function setPrefs(next: Prefs) {
  prefsCache = next;
  write(PREFS_KEY, next);
  emit();
}

export function useCart(): CartLine[] {
  return useSyncExternalStore(subscribe, loadCart, () => EMPTY_CART);
}

function saveCart(lines: CartLine[]) {
  cartCache = lines;
  write(CART_KEY, lines);
  emit();
}

export const MAX_QTY = 10;

/**
 * Adds a plan to the cart. `maxQty` is 1 for plans activated on the buyer's own account
 * (buying two of those makes no sense); gift cards and keys allow up to MAX_QTY.
 */
export function addToCart(slug: string, planId: string, qty = 1, maxQty = MAX_QTY) {
  const lines = loadCart();
  const existing = lines.find((l) => l.slug === slug && l.planId === planId);
  saveCart(
    existing
      ? lines.map((l) => (l === existing ? { ...l, qty: Math.min(maxQty, l.qty + qty) } : l))
      : [...lines, { slug, planId, qty: Math.min(maxQty, qty) }],
  );
}

export function setLineQty(slug: string, planId: string, qty: number, maxQty = MAX_QTY) {
  const lines = loadCart();
  saveCart(
    qty <= 0
      ? lines.filter((l) => !(l.slug === slug && l.planId === planId))
      : lines.map((l) => (l.slug === slug && l.planId === planId ? { ...l, qty: Math.min(maxQty, qty) } : l)),
  );
}

/** Duration plans go on one account, so they're limited to one per cart line. */
export function maxQtyFor(plan: { months?: number }): number {
  return plan.months ? 1 : MAX_QTY;
}

export function clearCart() {
  saveCart([]);
}

function loadLastOrder(): LastOrder | null {
  if (lastOrderCache !== undefined) return lastOrderCache;
  const saved = read<LastOrder>(LAST_ORDER_KEY) as Partial<LastOrder> | null;
  const fresh = saved && typeof saved.id === "string" && typeof saved.email === "string" && typeof saved.at === "number" && Date.now() - saved.at < LAST_ORDER_HOURS * 3600_000;
  lastOrderCache = fresh ? (saved as LastOrder) : null;
  if (saved && !fresh) {
    try {
      window.localStorage.removeItem(LAST_ORDER_KEY);
    } catch {
      /* storage unavailable */
    }
  }
  return lastOrderCache;
}

/** The last crypto order placed in this browser within a day, or null. */
export function useLastOrder(): LastOrder | null {
  return useSyncExternalStore(subscribe, loadLastOrder, () => null);
}

export function rememberOrder(id: string, email: string) {
  lastOrderCache = { id, email, at: Date.now() };
  write(LAST_ORDER_KEY, lastOrderCache);
  emit();
}
