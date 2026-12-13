"use client";

import Link from "next/link";
import { useMemo, useState, useSyncExternalStore } from "react";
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

/** One tap to change the display currency: a native select styled as a pill (works well on phones). */
export function CurrencyPicker() {
  const { currency } = usePrefs();
  return (
    <label className="relative flex h-10 shrink-0 cursor-pointer items-center gap-1.5 rounded-full border border-edge bg-panel pr-2.5 pl-3 text-xs font-semibold text-fg-2 focus-within:border-lime hover:border-edge-2 hover:text-fg">
      <Icon name="globe" className="size-4 text-lime" />
      <span className="font-mono">{currency}</span>
      <svg aria-hidden viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} className="size-3.5 text-fg-3">
        <path d="m6 9 6 6 6-6" />
      </svg>
      <select
        aria-label="Show prices in"
        value={currency}
        onChange={(e) => {
          const next = e.currentTarget.value;
          if (isCurrencyCode(next)) setPrefs({ currency: next });
        }}
        className="absolute inset-0 cursor-pointer appearance-none opacity-0"
      >
        {CURRENCIES.map((c) => (
          <option key={c.code} value={c.code}>
            {c.code} — {currencyNames.of(c.code) ?? c.code}
            {c.code === "USD" ? " (checkout currency)" : ""}
          </option>
        ))}
      </select>
    </label>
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
