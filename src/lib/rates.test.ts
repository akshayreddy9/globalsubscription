import { afterEach, describe, expect, it, vi } from "vitest";
import { POST as job } from "@/app/api/jobs/rates/route";
import { CURRENCIES } from "@/config/currencies";
import { run } from "@/lib/db/client";
import { parseRates, readRates, updateRates, type LiveRates } from "@/lib/rates";
import { defaultSettings, toPublic, withDefaults } from "@/lib/settings/schema";

const expired = vi.hoisted(() => [] as string[]);
vi.mock("next/cache", () => ({ revalidateTag: (tag: string) => void expired.push(tag) }));

const built: LiveRates = { asOf: "2026-01-01", rates: Object.fromEntries(CURRENCIES.map((c) => [c.code, c.rate])) };
/** A source answer with every rate 1% above the built-in one. */
const answer = (date: string, changes: Record<string, unknown> = {}) => ({ date, usd: { ...Object.fromEntries(CURRENCIES.map((c) => [c.code.toLowerCase(), c.rate * 1.01])), usd: 1, ...changes } });
const ok = (body: unknown) => new Response(JSON.stringify(body));
const inr = built.rates.INR;

afterEach(async () => {
  vi.unstubAllGlobals();
  expired.length = 0;
  await run("DELETE FROM settings WHERE key = 'rates'");
});

describe("exchange rates", () => {
  it("covers every display currency and always keeps USD at 1", () => {
    const r = parseRates(answer("2026-12-27", { usd: 5 }), built)!;
    expect(Object.keys(r.rates).sort()).toEqual(CURRENCIES.map((c) => c.code).sort());
    expect(r.rates.USD).toBe(1);
    expect(r.rates.INR).toBeCloseTo(inr * 1.01);
  });

  it("keeps the previous rate when one is missing or absurd", () => {
    for (const bad of [undefined, null, 0, -3, "90", inr * 100, inr / 100]) expect(parseRates(answer("2026-12-27", { inr: bad }), built)!.rates.INR).toBe(inr);
  });

  it("rejects answers it can't read", () => {
    for (const bad of [null, "x", {}, { date: "2026-12-27" }, { date: "soon", usd: {} }, { date: "2026-12-27", usd: {} }]) expect(parseRates(bad, built)).toBeNull();
  });

  it("saves new rates, uses the backup address, and skips a day it already has", async () => {
    const get = vi.fn().mockRejectedValueOnce(new Error("down")).mockImplementation(async () => ok(answer("2027-01-02")));
    vi.stubGlobal("fetch", get);
    expect((await updateRates())!.asOf).toBe("2027-01-02");
    expect(get).toHaveBeenCalledTimes(2);
    expect((await readRates()).rates.INR).toBeCloseTo(inr * 1.01);
    expect(await updateRates()).toBeNull();
  });

  it("keeps the last good rates when every source is down", async () => {
    vi.stubGlobal("fetch", async () => ok(answer("2027-01-02")));
    await updateRates();
    vi.stubGlobal("fetch", async () => new Response("", { status: 503 }));
    await expect(updateRates()).rejects.toThrow("503");
    expect((await readRates()).asOf).toBe("2027-01-02");
  });

  it("only runs for the scheduler, and refreshes the store when rates changed", async () => {
    vi.stubGlobal("fetch", async () => ok(answer("2027-01-02")));
    const call = (type?: string) => job(new Request("https://x.test", { method: "POST", headers: type ? { "ce-type": type } : {} }));
    expect((await call()).status).toBe(400);
    expect(expired).toEqual([]);
    expect((await call("com.vercel.schedule.v1beta")).status).toBe(200);
    expect((await call("com.vercel.schedule.v1beta")).status).toBe(200);
    expect(expired).toEqual(["rates"]);
  });

  it("shows live rates unless the owner sets their own", () => {
    const live = { asOf: "2027-01-02", rates: { ...built.rates, INR: 99 } };
    // Settings saved before this option existed follow the live rates.
    const old = withDefaults({ currency: { ratesAsOf: "2026-11-01", rates: { INR: 84.5 } } });
    expect(toPublic(old, live)).toMatchObject({ ratesAsOf: "2027-01-02", rates: { INR: 99 } });
    const own = { ...defaultSettings, currency: { ...old.currency, auto: false } };
    expect(toPublic(own, live)).toMatchObject({ ratesAsOf: "2026-11-01", rates: { INR: 84.5 } });
  });
});
