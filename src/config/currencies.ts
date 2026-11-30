/**
 * Display currencies. Orders are priced and charged in USD; other currencies are shown as
 * clearly-marked estimates. Rates are units per 1 USD.
 * TODO(launch): update these rates regularly, or load them from an FX API.
 */
export const BASE_CURRENCY = "USD";
export const RATES_AS_OF = "2026-11-01";

export const CURRENCIES = [
  { code: "USD", rate: 1 },
  { code: "EUR", rate: 0.92 },
  { code: "GBP", rate: 0.79 },
  { code: "INR", rate: 84.5 },
  { code: "AED", rate: 3.6725 },
  { code: "SAR", rate: 3.75 },
  { code: "PKR", rate: 278 },
  { code: "BDT", rate: 120 },
  { code: "AUD", rate: 1.53 },
  { code: "CAD", rate: 1.38 },
  { code: "SGD", rate: 1.34 },
  { code: "MYR", rate: 4.45 },
  { code: "IDR", rate: 15800 },
  { code: "PHP", rate: 58 },
  { code: "JPY", rate: 152 },
  { code: "BRL", rate: 5.6 },
  { code: "MXN", rate: 18.5 },
  { code: "TRY", rate: 34 },
  { code: "ZAR", rate: 18 },
  { code: "NGN", rate: 1600 },
] as const;

export type CurrencyCode = (typeof CURRENCIES)[number]["code"];

export function isCurrencyCode(v: unknown): v is CurrencyCode {
  return CURRENCIES.some((c) => c.code === v);
}

export function rateFor(code: CurrencyCode): number {
  return CURRENCIES.find((c) => c.code === code)!.rate;
}
