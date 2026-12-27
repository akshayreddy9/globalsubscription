import { BASE_CURRENCY, CURRENCIES, RATES_AS_OF } from "@/config/currencies";
import { one, run } from "@/lib/db/client";

/*
 * Exchange rates for the display currencies, refreshed by a scheduled job (see vercel.json) and
 * kept in the database. They only change what visitors see: orders are always charged in USD.
 *
 * Source: the open currency-api dataset (CC0, daily, no key), with its second address as a backup.
 */

export interface LiveRates {
  /** The day the rates are for, YYYY-MM-DD. */
  asOf: string;
  /** Units per 1 USD. */
  rates: Record<string, number>;
}

const SOURCES = ["https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/usd.min.json", "https://latest.currency-api.pages.dev/v1/currencies/usd.min.json"];

/** A rate that more than doubles or halves between updates is treated as a mistake in the data. */
const MAX_JUMP = 2;

const BUILT_IN: LiveRates = { asOf: RATES_AS_OF, rates: Object.fromEntries(CURRENCIES.map((c) => [c.code, c.rate])) };

/** Reads a source's answer. A currency that is missing or looks wrong keeps its previous rate; null if none is usable. */
export function parseRates(body: unknown, previous: LiveRates): LiveRates | null {
  const { date, usd } = (body ?? {}) as { date?: unknown; usd?: Record<string, unknown> };
  if (typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date) || !usd || typeof usd !== "object") return null;
  const rates: Record<string, number> = {};
  let fresh = 0;
  for (const { code, rate: builtIn } of CURRENCIES) {
    const before = previous.rates[code] ?? builtIn;
    const next = usd[code.toLowerCase()];
    const ok = code !== BASE_CURRENCY && typeof next === "number" && next > before / MAX_JUMP && next < before * MAX_JUMP;
    if (ok) fresh += 1;
    // Five digits is plenty for an estimate, and stays readable in the admin panel.
    rates[code] = ok ? Number(next.toPrecision(5)) : before;
  }
  return fresh > 0 ? { asOf: date, rates } : null;
}

/** The latest saved rates, or the built-in ones until the first update. */
export async function readRates(): Promise<LiveRates> {
  const row = await one<{ value: string }>("SELECT value FROM settings WHERE key = 'rates'");
  if (!row) return BUILT_IN;
  const saved = JSON.parse(row.value) as LiveRates;
  return { asOf: saved.asOf, rates: { ...BUILT_IN.rates, ...saved.rates } };
}

/** Fetches and saves newer rates. Returns null when the saved ones are already up to date; throws if no source works. */
export async function updateRates(): Promise<LiveRates | null> {
  const row = await one<{ value: string }>("SELECT value FROM settings WHERE key = 'rates'");
  const previous = await readRates();
  const problems: string[] = [];
  for (const url of SOURCES) {
    try {
      const res = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(15_000) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const next = parseRates(await res.json(), previous);
      if (!next) throw new Error("unreadable rates");
      if (row && next.asOf <= previous.asOf) return null;
      await run("INSERT INTO settings (key, value, updated_at) VALUES ('rates', ?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at", [JSON.stringify(next), new Date().toISOString()]);
      return next;
    } catch (err) {
      problems.push(`${new URL(url).host}: ${err instanceof Error ? err.message : err}`);
    }
  }
  throw new Error(`Exchange rates not updated. ${problems.join("; ")}`);
}
