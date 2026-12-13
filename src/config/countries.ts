import { isCurrencyCode, type CurrencyCode } from "./currencies";

/** Countries offered in the home page country checker (ISO 3166-1 alpha-2). Names come from Intl.DisplayNames. */
export const COUNTRIES = [
  "US", "GB", "CA", "AU", "NZ", "IE", "IN", "PK", "BD", "LK", "NP", "AE", "SA", "QA", "KW", "OM", "BH", "EG", "MA", "TR",
  "IL", "SG", "MY", "ID", "PH", "TH", "VN", "JP", "KR", "HK", "TW", "CN", "DE", "FR", "ES", "IT", "NL", "BE", "PT", "AT",
  "CH", "SE", "NO", "DK", "FI", "PL", "CZ", "RO", "GR", "UA", "RU", "MX", "BR", "AR", "CO", "CL", "PE", "ZA", "NG", "KE",
] as const;

export type CountryCode = (typeof COUNTRIES)[number];

const EURO = new Set(["IE", "DE", "FR", "ES", "IT", "NL", "BE", "PT", "AT", "FI", "GR"]);
const OWN_CURRENCY: Record<string, string> = {
  US: "USD", GB: "GBP", CA: "CAD", AU: "AUD", IN: "INR", PK: "PKR", BD: "BDT", AE: "AED", SA: "SAR", SG: "SGD",
  MY: "MYR", ID: "IDR", PH: "PHP", JP: "JPY", BR: "BRL", MX: "MXN", TR: "TRY", ZA: "ZAR", NG: "NGN",
};

export function isCountryCode(v: unknown): v is CountryCode {
  return typeof v === "string" && (COUNTRIES as readonly string[]).includes(v);
}

/** Best display currency for a country; USD when we don't list its local currency. */
export function currencyForCountry(country: string): CurrencyCode {
  const code = EURO.has(country) ? "EUR" : OWN_CURRENCY[country];
  return isCurrencyCode(code) ? code : "USD";
}

/**
 * Fixed English names. Intl.DisplayNames differs between Node and browsers (e.g. "Hong Kong SAR
 * China" vs "Hong Kong SAR"), which breaks hydration, so names are pinned here.
 */
const NAMES: Record<string, string> = {
  US: "United States", GB: "United Kingdom", CA: "Canada", AU: "Australia", NZ: "New Zealand", IE: "Ireland", IN: "India",
  PK: "Pakistan", BD: "Bangladesh", LK: "Sri Lanka", NP: "Nepal", AE: "United Arab Emirates", SA: "Saudi Arabia", QA: "Qatar",
  KW: "Kuwait", OM: "Oman", BH: "Bahrain", EG: "Egypt", MA: "Morocco", TR: "Türkiye", IL: "Israel", SG: "Singapore",
  MY: "Malaysia", ID: "Indonesia", PH: "Philippines", TH: "Thailand", VN: "Vietnam", JP: "Japan", KR: "South Korea",
  HK: "Hong Kong", TW: "Taiwan", CN: "China", DE: "Germany", FR: "France", ES: "Spain", IT: "Italy", NL: "Netherlands",
  BE: "Belgium", PT: "Portugal", AT: "Austria", CH: "Switzerland", SE: "Sweden", NO: "Norway", DK: "Denmark", FI: "Finland",
  PL: "Poland", CZ: "Czechia", RO: "Romania", GR: "Greece", UA: "Ukraine", RU: "Russia", MX: "Mexico", BR: "Brazil",
  AR: "Argentina", CO: "Colombia", CL: "Chile", PE: "Peru", ZA: "South Africa", NG: "Nigeria", KE: "Kenya",
};

export function countryName(code: string): string {
  return NAMES[code] ?? code;
}

/** Time zone → country. Checked before the browser language, which is often en-US everywhere. */
const TIMEZONE_COUNTRY: Record<string, CountryCode> = {
  "Asia/Kolkata": "IN", "Asia/Calcutta": "IN", "Asia/Karachi": "PK", "Asia/Dhaka": "BD", "Asia/Dubai": "AE",
  "Asia/Riyadh": "SA", "Asia/Singapore": "SG", "Asia/Kuala_Lumpur": "MY", "Asia/Jakarta": "ID", "Asia/Manila": "PH",
  "Asia/Tokyo": "JP", "Europe/London": "GB", "Europe/Berlin": "DE", "Europe/Paris": "FR", "Europe/Madrid": "ES",
  "Europe/Rome": "IT", "Europe/Amsterdam": "NL", "Europe/Istanbul": "TR", "Australia/Sydney": "AU",
  "Australia/Melbourne": "AU", "America/Toronto": "CA", "America/Sao_Paulo": "BR", "America/Mexico_City": "MX",
  "Africa/Lagos": "NG", "Africa/Johannesburg": "ZA", "America/New_York": "US", "America/Chicago": "US",
  "America/Denver": "US", "America/Los_Angeles": "US",
};

/**
 * Best guess at the visitor's country. The time zone reflects where the device actually is;
 * the language region is a weaker hint (many people keep their browser in en-US).
 */
export function guessCountry(languages: readonly string[], timeZone?: string): CountryCode | null {
  if (timeZone && TIMEZONE_COUNTRY[timeZone]) return TIMEZONE_COUNTRY[timeZone];
  for (const tag of languages) {
    const region = tag.split("-")[1]?.toUpperCase();
    if (region && isCountryCode(region)) return region;
  }
  return null;
}
