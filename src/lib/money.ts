import { BASE_CURRENCY, rateFor, type CurrencyCode } from "@/config/currencies";

/**
 * Prices are stored as integer US cents. Floats only appear when formatting, or when
 * producing a clearly-labelled estimate in another currency.
 */

export function formatUsd(cents: number, locale = "en-US"): string {
  const whole = cents % 100 === 0;
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency: BASE_CURRENCY,
    minimumFractionDigits: whole ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(cents / 100);
}

/**
 * Estimated price in a display currency. Large amounts are rounded to whole units.
 * `rate` (units per USD) comes from the admin-managed settings; the config value is a fallback.
 */
export function formatEstimate(cents: number, currency: CurrencyCode, locale = "en-US", rate?: number): string {
  if (currency === BASE_CURRENCY) return formatUsd(cents, locale);
  const value = (cents / 100) * (rate ?? rateFor(currency));
  const digits = value >= 100 ? 0 : 2;
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency,
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(value);
}

/** Decimal string for structured data ("12.99"), computed without float arithmetic. */
export function centsToDecimal(cents: number): string {
  const sign = cents < 0 ? "-" : "";
  const abs = Math.abs(cents);
  return `${sign}${Math.floor(abs / 100)}.${String(abs % 100).padStart(2, "0")}`;
}
