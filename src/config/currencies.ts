/**
 * Display currencies. Orders are priced and charged in USD; other currencies are shown as
 * clearly-marked estimates. Rates are units per 1 USD. These are only the starting point: a
 * scheduled job keeps the real ones current (see lib/rates.ts).
 */
export const BASE_CURRENCY = "USD";
export const RATES_AS_OF = "2026-12-27";

export const CURRENCIES = [
  { code: "USD", rate: 1 },
  { code: "EUR", rate: 0.93236 },
  { code: "GBP", rate: 0.78138 },
  { code: "INR", rate: 92.911 },
  { code: "AED", rate: 3.6725 },
  { code: "SAR", rate: 3.75 },
  { code: "PKR", rate: 276 },
  { code: "BDT", rate: 125.2 },
  { code: "AUD", rate: 1.5338 },
  { code: "CAD", rate: 1.4346 },
  { code: "SGD", rate: 1.2991 },
  { code: "MYR", rate: 4.1594 },
  { code: "IDR", rate: 18425 },
  { code: "PHP", rate: 64.103 },
  { code: "JPY", rate: 161.92 },
  { code: "BRL", rate: 5.6501 },
  { code: "MXN", rate: 19.849 },
  { code: "TRY", rate: 51.627 },
  { code: "ZAR", rate: 17.718 },
  { code: "NGN", rate: 1396 },
] as const;

export type CurrencyCode = (typeof CURRENCIES)[number]["code"];

export function isCurrencyCode(v: unknown): v is CurrencyCode {
  return CURRENCIES.some((c) => c.code === v);
}

export function rateFor(code: CurrencyCode): number {
  return CURRENCIES.find((c) => c.code === code)!.rate;
}
