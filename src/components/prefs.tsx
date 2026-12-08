"use client";

import Link from "next/link";
import { useMemo, useRef, useSyncExternalStore } from "react";
import { COUNTRIES, countryName, currencyForCountry, isCountryCode } from "@/config/countries";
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

/* ---------- Country & currency picker ---------- */

function useCountryOptions() {
  return useMemo(() => COUNTRIES.map((c) => ({ code: c, name: countryName(c) })).sort((a, b) => a.name.localeCompare(b.name)), []);
}

export function PrefsPicker() {
  const prefs = usePrefs();
  const ref = useRef<HTMLDialogElement>(null);
  const countries = useCountryOptions();
  const label = prefs.country ? countryName(prefs.country) : "Worldwide";

  return (
    <>
      <button
        type="button"
        onClick={() => ref.current?.showModal()}
        className="flex h-10 shrink-0 items-center gap-2 rounded-full border border-edge bg-panel px-3 text-xs font-semibold text-fg-2 hover:border-edge-2 hover:text-fg"
      >
        <Icon name="globe" className="size-4 text-lime" />
        {/* Icon + currency only on small phones, so the header never overflows. */}
        <span className="hidden max-w-28 truncate sm:inline">{label}</span>
        <span className="hidden text-fg-3 sm:inline">·</span>
        <span className="font-mono">{prefs.currency}</span>
        <span className="sr-only">
          {label} — change country and currency
        </span>
      </button>
      <dialog ref={ref} className="m-auto w-[min(92vw,26rem)] rounded-[var(--radius-card)] border border-edge-2 bg-panel p-0 text-fg backdrop:bg-black/70 backdrop:backdrop-blur-sm">
        <form
          method="dialog"
          className="p-6"
          onSubmit={(e) => {
            const data = new FormData(e.currentTarget);
            const country = data.get("country");
            const currency = data.get("currency");
            setPrefs({ country: isCountryCode(country) ? country : null, currency: isCurrencyCode(currency) ? currency : "USD" });
          }}
        >
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="text-lg font-semibold">Your country & currency</h2>
              <p className="mt-1 text-sm text-fg-2">We use your country to check which services work for you.</p>
            </div>
            <button type="submit" value="cancel" formNoValidate aria-label="Close" className="rounded-full p-1 text-fg-3 hover:text-fg">
              <Icon name="x" />
            </button>
          </div>
          <label className="mt-6 block text-sm font-semibold" htmlFor="pref-country">
            Country
          </label>
          <select
            id="pref-country"
            name="country"
            defaultValue={prefs.country ?? ""}
            key={`c-${prefs.country}`}
            className="field mt-2"
            onChange={(e) => {
              const select = e.currentTarget.form?.elements.namedItem("currency") as HTMLSelectElement | null;
              if (select && isCountryCode(e.currentTarget.value)) select.value = currencyForCountry(e.currentTarget.value);
            }}
          >
            <option value="">Other / prefer not to say</option>
            {countries.map((c) => (
              <option key={c.code} value={c.code}>
                {c.name}
              </option>
            ))}
          </select>
          <label className="mt-4 block text-sm font-semibold" htmlFor="pref-currency">
            Show prices in
          </label>
          <select id="pref-currency" name="currency" defaultValue={prefs.currency} key={`k-${prefs.currency}`} className="field mt-2">
            {CURRENCIES.map((c) => (
              <option key={c.code} value={c.code}>
                {c.code}
                {c.code === "USD" ? " — US dollar (checkout currency)" : ""}
              </option>
            ))}
          </select>
          <p className="mt-3 text-xs text-fg-3">All orders are charged in USD. Other currencies are estimates.</p>
          <button type="submit" className="btn btn-primary mt-6 w-full">
            Save
          </button>
        </form>
      </dialog>
    </>
  );
}

/* ---------- Availability ---------- */

export function AvailabilityBadge({ availability, compact = false }: { availability: Availability; compact?: boolean }) {
  const { country } = usePrefs();
  if (!country) {
    return (
      <p className="flex items-center gap-2 text-sm text-fg-2">
        <Icon name="globe" className="size-4 text-fg-3" />
        {availability.kind === "worldwide" ? "Works worldwide" : "Choose your country (top of page) to check availability"}
      </p>
    );
  }
  const ok = isAvailableIn(availability, country);
  const name = countryName(country);
  return (
    <p className={`flex items-center gap-2 text-sm font-semibold ${ok ? "text-good" : "text-bad"}`}>
      <span className={`grid size-5 place-items-center rounded-full ${ok ? "bg-good/15" : "bg-bad/15"}`}>
        <Icon name={ok ? "check" : "x"} className="size-3" />
      </span>
      {ok ? `Works in ${name}` : `Not available in ${name}`}
      {!compact && !ok && <span className="font-normal text-fg-3">— see where it works below</span>}
    </p>
  );
}

export function useAvailableHere(availability: Availability): boolean | null {
  const { country } = usePrefs();
  return country ? isAvailableIn(availability, country) : null;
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

/** Homepage widget: pick a country, see how many services work there. */
export function CountryChecker({ products }: { products: { slug: string; title: string; availability: Availability }[] }) {
  const prefs = usePrefs();
  const countries = useCountryOptions();
  const country = prefs.country;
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
          setPrefs({ country: isCountryCode(value) ? value : null, currency: isCountryCode(value) ? currencyForCountry(value) : prefs.currency });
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
