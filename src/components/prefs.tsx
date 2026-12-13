"use client";

import Link from "next/link";
import { useEffect, useId, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { COUNTRIES, countryName, isCountryCode, type CountryCode } from "@/config/countries";
import { CURRENCIES, isCurrencyCode } from "@/config/currencies";
import { isAvailableIn, type Availability } from "@/lib/catalog/logic";
import { setPrefs, usePrefs } from "@/lib/client/store";
import { currentShift } from "@/lib/hours";
import { formatEstimate } from "@/lib/money";
import { useSettings } from "./settings-provider";
import { Icon } from "./ui";

/* ---------- Prices ---------- */

/** Price in the visitor's display currency. Server render is exact USD; other currencies are marked "≈". */
export function Price({ cents, className = "" }: { cents: number; className?: string }) {
  const { currency } = usePrefs();
  const { rates } = useSettings();
  if (currency === "USD") return <span className={className}>{formatEstimate(cents, "USD", "en-US")}</span>;
  return (
    <span className={className} title={`Charged as ${formatEstimate(cents, "USD", "en-US")} USD`}>
      ≈ {formatEstimate(cents, currency, undefined, rates[currency])}
    </span>
  );
}

/**
 * Our price with the provider's official price struck through and the discount, e.g.
 * ~~$13.99~~ $4.99 −64%. Falls back to a plain price when there's no verified official price.
 */
export function DealPrice({
  cents,
  officialCents,
  pct,
  size = "md",
  className = "",
}: {
  cents: number;
  officialCents?: number;
  pct?: number;
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  const main = { sm: "text-sm", md: "text-xl", lg: "text-2xl" }[size];
  const old = { sm: "text-[11px]", md: "text-xs", lg: "text-sm" }[size];
  return (
    <span className={`inline-flex flex-col ${className}`}>
      {officialCents && (
        <span className={`flex items-center gap-1.5 ${old}`}>
          <Price cents={officialCents} className="font-mono whitespace-nowrap text-fg-3 line-through decoration-coral/70 decoration-2" />
          {pct && <span className="rounded-full bg-coral/15 px-1.5 py-px text-[10px] font-extrabold whitespace-nowrap text-coral">−{pct}%</span>}
        </span>
      )}
      <Price cents={cents} className={`font-mono font-semibold whitespace-nowrap text-lime ${main}`} />
    </span>
  );
}

/** Explains that non-USD prices are estimates. Renders nothing for USD shoppers. */
export function CurrencyNote({ cents }: { cents?: number }) {
  const { currency } = usePrefs();
  const { ratesAsOf } = useSettings();
  if (currency === "USD") return null;
  return (
    <p className="text-xs text-fg-3">
      {cents !== undefined && <>Charged as {formatEstimate(cents, "USD", "en-US")} USD. </>}
      {currency} prices are estimates (rates from {ratesAsOf}); your bank sets the final amount.
    </p>
  );
}

/* ---------- Currency picker ---------- */

const currencyNames = new Intl.DisplayNames(["en"], { type: "currency" });

/**
 * One tap to change the display currency. A custom listbox (not the browser's native menu) so the
 * open list matches the site: dark panel, lime highlight. Keyboard: arrows, Home/End, Enter, Escape.
 */
export function CurrencyPicker() {
  const { currency } = usePrefs();
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const listId = useId();

  const openList = () => {
    setActive(Math.max(0, CURRENCIES.findIndex((c) => c.code === currency)));
    setOpen(true);
  };
  const close = (focusButton = true) => {
    setOpen(false);
    if (focusButton) buttonRef.current?.focus();
  };
  const choose = (code: string) => {
    if (isCurrencyCode(code)) setPrefs({ currency: code });
    close();
  };

  // Close on outside click; focus the list and keep the active option in view while open.
  useEffect(() => {
    if (!open) return;
    listRef.current?.focus();
    const onDown = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) close(false);
    };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, [open]);
  useEffect(() => {
    if (open) listRef.current?.querySelector(`[data-index="${active}"]`)?.scrollIntoView({ block: "nearest" });
  }, [open, active]);

  const onListKey = (e: React.KeyboardEvent) => {
    const last = CURRENCIES.length - 1;
    const moves: Record<string, number> = { ArrowDown: Math.min(last, active + 1), ArrowUp: Math.max(0, active - 1), Home: 0, End: last };
    if (e.key in moves) {
      e.preventDefault();
      setActive(moves[e.key]);
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      choose(CURRENCIES[active].code);
    } else if (e.key === "Escape" || e.key === "Tab") {
      if (e.key === "Escape") e.preventDefault();
      close(e.key === "Escape");
    } else if (/^[a-z]$/i.test(e.key)) {
      // Type a letter to jump to the next currency starting with it.
      const k = e.key.toUpperCase();
      const order = [...CURRENCIES.slice(active + 1), ...CURRENCIES.slice(0, active + 1)];
      const hit = order.find((c) => c.code.startsWith(k));
      if (hit) setActive(CURRENCIES.indexOf(hit));
    }
  };

  return (
    <div ref={rootRef} className="relative shrink-0">
      <button
        ref={buttonRef}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-label={`Prices shown in ${currency}. Change currency`}
        onClick={() => (open ? close() : openList())}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            openList();
          }
        }}
        className={`flex h-10 items-center gap-1.5 rounded-full border bg-panel pr-2.5 pl-3 text-xs font-semibold transition hover:border-edge-2 hover:text-fg ${open ? "border-lime text-fg" : "border-edge text-fg-2"}`}
      >
        <Icon name="globe" className="size-4 text-lime" />
        <span className="font-mono">{currency}</span>
        <svg aria-hidden viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className={`size-3.5 text-fg-3 transition-transform ${open ? "rotate-180" : ""}`}>
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>
      {open && (
        <div className="absolute top-full right-0 z-50 mt-2 w-[min(18rem,calc(100vw-2rem))] overflow-hidden rounded-2xl border border-edge-2 bg-panel shadow-2xl shadow-black/60">
          <p className="border-b border-edge px-4 py-3 text-xs text-fg-3">Show prices in · checkout is in USD</p>
          <ul
            ref={listRef}
            id={listId}
            role="listbox"
            tabIndex={-1}
            aria-label="Currency"
            aria-activedescendant={`${listId}-${active}`}
            onKeyDown={onListKey}
            className="max-h-80 overflow-y-auto overscroll-contain p-1.5 outline-none [scrollbar-width:thin]"
          >
            {CURRENCIES.map((c, i) => {
              const selected = c.code === currency;
              return (
                <li
                  key={c.code}
                  id={`${listId}-${i}`}
                  data-index={i}
                  role="option"
                  aria-selected={selected}
                  onPointerEnter={() => setActive(i)}
                  onClick={() => choose(c.code)}
                  className={`flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 text-sm ${i === active ? "bg-panel-2 text-fg" : "text-fg-2"}`}
                >
                  <span className={`w-10 font-mono text-xs font-semibold ${selected ? "text-lime" : "text-fg"}`}>{c.code}</span>
                  <span className="min-w-0 flex-1 truncate">{currencyNames.of(c.code) ?? c.code}</span>
                  {c.code === "USD" && <span className="rounded-full bg-lime/15 px-2 py-0.5 text-[10px] font-bold text-lime uppercase">Checkout</span>}
                  {selected && <Icon name="check" className="size-4 shrink-0 text-lime" />}
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}

/* ---------- Availability ---------- */

/** Where a service works, without asking for the visitor's country. */
export function AvailabilityBadge({ availability, compact = false }: { availability: Availability; compact?: boolean }) {
  const text =
    availability.kind === "worldwide"
      ? "Works worldwide"
      : availability.kind === "except"
        ? `Works almost everywhere (not in ${availability.countries.length} ${availability.countries.length === 1 ? "country" : "countries"})`
        : `Works in ${availability.countries.length} ${availability.countries.length === 1 ? "country" : "countries"}`;
  return (
    <p className="flex items-center gap-2 text-sm text-fg-2">
      <Icon name="globe" className="size-4 text-fg-3" />
      {text}
      {!compact && availability.kind !== "worldwide" && <span className="text-fg-3">— see the list below</span>}
    </p>
  );
}

export function AvailabilityList({ availability }: { availability: Availability }) {
  if (availability.kind === "worldwide") return <p className="text-fg-2">Works in every country we sell to.</p>;
  const names = availability.countries.map((c) => countryName(c)).sort();
  return (
    <p className="leading-relaxed text-fg-2">
      {availability.kind === "only" ? "Works only in: " : "Works everywhere except: "}
      <span className="text-fg">{names.join(", ")}</span>.
    </p>
  );
}

/** Homepage widget: pick a country, see how many services work there. Nothing is saved. */
export function CountryChecker({ products }: { products: { slug: string; title: string; availability: Availability }[] }) {
  const [country, setCountry] = useState<CountryCode | null>(null);
  const countries = useMemo(() => COUNTRIES.map((c) => ({ code: c, name: countryName(c) })).sort((a, b) => a.name.localeCompare(b.name)), []);
  const available = country ? products.filter((p) => isAvailableIn(p.availability, country)) : products;

  return (
    <div className="card p-6 sm:p-8">
      <label htmlFor="checker-country" className="text-sm font-semibold text-fg-2">
        Check your country
      </label>
      <select
        id="checker-country"
        value={country ?? ""}
        onChange={(e) => {
          const value = e.currentTarget.value;
          setCountry(isCountryCode(value) ? value : null);
        }}
        className="field mt-2 h-12 text-base"
      >
        <option value="">Select a country…</option>
        {countries.map((c) => (
          <option key={c.code} value={c.code}>
            {c.name}
          </option>
        ))}
      </select>
      <p className="mt-6 font-display text-4xl font-bold text-lime" aria-live="polite">
        {available.length}{" "}
        <span className="ml-1 font-sans text-base font-semibold text-fg-2">
          of {products.length} services {country ? `work in ${countryName(country)}` : "available"}
        </span>
      </p>
      <ul className="mt-5 flex flex-wrap gap-2">
        {products.map((p) => {
          const ok = !country || isAvailableIn(p.availability, country);
          return (
            <li key={p.slug}>
              <Link href={`/product/${p.slug}`} className={`chip ${ok ? "hover:border-lime hover:text-fg" : "line-through opacity-40"}`}>
                {p.title}
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/* ---------- Support hours in the visitor's time zone ---------- */

function subscribeMinute(cb: () => void) {
  const id = window.setInterval(cb, 30_000);
  return () => window.clearInterval(id);
}

export function SupportStatus({ variant = "inline" }: { variant?: "inline" | "card" }) {
  const minute = useSyncExternalStore(subscribeMinute, () => Math.floor(Date.now() / 60_000), () => null);
  const { supportHours } = useSettings();
  const { open, close, timeZone } = supportHours;

  if (minute === null) {
    const text = `Delivery team hours ${open}–${close} (${timeZone})`;
    return variant === "card" ? <p className="text-sm text-fg-2">{text}</p> : <span>{text}</span>;
  }

  const shift = currentShift(new Date(minute * 60_000), supportHours);
  const fmt = new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" });
  const range = `${fmt.format(shift.opens)} – ${fmt.format(shift.closes)}`;
  const dot = <span className={`inline-block size-2 rounded-full ${shift.isOpen ? "bg-good shadow-[0_0_0_4px_rgb(74_222_128/0.2)]" : "bg-fg-3"}`} />;

  if (variant === "card") {
    return (
      <div>
        <p className="flex items-center gap-2 font-semibold">
          {dot} {shift.isOpen ? "Delivery team online now" : "Delivery team offline"}
        </p>
        <p className="mt-1 text-sm text-fg-2">Daily, {range} your time.</p>
      </div>
    );
  }
  return (
    <span className="inline-flex items-center gap-2">
      {dot}
      {shift.isOpen ? "Team online" : "Team offline"} · {range} your time
    </span>
  );
}
