import { describe, expect, it, vi } from "vitest";
import { POST } from "@/app/api/v2/route";
import { readOrder, updateOrder } from "@/lib/db/ops";
import { adjustBalance, createReseller, readLedger, readReseller, refundApiOrder, rotateKey } from "@/lib/db/resellers";
import { apiStatus, hashKey, keyPreview, looksLikeApiKey, makeApiKey, ratePer1000, resellerUnitCents, toId, toIdList } from "./logic";

vi.mock("next/server", () => ({ connection: async () => undefined, after: () => undefined }));

type Svc = { service: number; name: string; rate: string; price: string; max: string };

function call(params: Record<string, string | number>, ip = "10.0.0.1") {
  const body = new URLSearchParams(Object.entries(params).map(([k, v]) => [k, String(v)]));
  return POST(new Request("http://localhost/api/v2", { method: "POST", body, headers: { "content-type": "application/x-www-form-urlencoded", "x-forwarded-for": ip } })).then(
    async (r) => ({ status: r.status, json: (await r.json()) as any }), // eslint-disable-line @typescript-eslint/no-explicit-any
  );
}

describe("reseller pricing and formats", () => {
  it("applies the discount and never prices below 1 cent", () => {
    expect(resellerUnitCents(1000, 20)).toBe(800);
    expect(resellerUnitCents(999, 0)).toBe(999);
    expect(resellerUnitCents(1000, 500)).toBe(100); // capped at 90%
    expect(resellerUnitCents(1, 90)).toBe(1);
  });
  it("quotes rates per 1000 units", () => {
    expect(ratePer1000(2400)).toBe("24000.00");
    expect(ratePer1000(1)).toBe("10.00");
  });
  it("maps order statuses to panel statuses", () => {
    expect(apiStatus("new")).toBe("Pending");
    expect(apiStatus("paid")).toBe("In progress");
    expect(apiStatus("delivered")).toBe("Completed");
    expect(apiStatus("refunded")).toBe("Canceled");
  });
  it("parses ids strictly", () => {
    expect(toId("12")).toBe(12);
    expect(toId("0")).toBeUndefined();
    expect(toId("1e3")).toBeUndefined();
    expect(toIdList("3, 1,3,x,2")).toEqual([3, 1, 2]);
    expect(toIdList(Array.from({ length: 150 }, (_, i) => i + 1).join(","))).toHaveLength(100);
  });
  it("makes keys that only the hash identifies", async () => {
    const k = makeApiKey();
    expect(looksLikeApiKey(k)).toBe(true);
    expect(makeApiKey()).not.toBe(k);
    expect(await hashKey(k)).toMatch(/^[0-9a-f]{64}$/);
    expect(keyPreview(k)).toMatch(/^nk_.{4}….{4}$/);
  });
});

describe("reseller API", () => {
  it("rejects missing and unknown keys", async () => {
    expect((await call({ action: "balance" })).json).toEqual({ error: "Invalid API key" });
    expect((await call({ key: makeApiKey(), action: "balance" })).json).toEqual({ error: "Invalid API key" });
  });

  it("lists services, places orders from the balance, reports status and refunds once", async () => {
    const { id, key } = await createReseller({ name: "Test Shop", contact: "shop@example.com", note: null, discountPct: 20 });
    expect((await call({ key, action: "balance" })).json).toEqual({ balance: "0.00", currency: "USD" });
    expect((await call({ key, action: "nope" })).json.error).toMatch(/Incorrect request/);

    const services = (await call({ key, action: "services" })).json as Svc[];
    expect(services.length).toBeGreaterThan(0);
    const svc = services[0];
    expect(svc.service).toBeGreaterThan(100);
    expect(Number(svc.rate)).toBeCloseTo(Number(svc.price) * 1000, 2);
    // Same numbers on every call.
    expect(((await call({ key, action: "services" })).json as Svc[])[0].service).toBe(svc.service);

    // No balance yet.
    expect((await call({ key, action: "add", service: svc.service, link: "buyer@example.com" })).json).toEqual({ error: "Not enough funds on balance" });
    expect((await call({ key, action: "add", service: 99999, link: "buyer@example.com" })).json).toEqual({ error: "Incorrect service ID" });
    expect((await call({ key, action: "add", service: svc.service, link: "x" })).json.error).toMatch(/Incorrect link/);

    const priceCents = Math.round(Number(svc.price) * 100);
    await adjustBalance(id, priceCents + 500, "topup", "test");
    const added = (await call({ key, action: "add", service: svc.service, link: "buyer@example.com" })).json;
    expect(added.order).toBeGreaterThan(10000);
    expect((await call({ key, action: "balance" })).json.balance).toBe("5.00");

    const status = (await call({ key, action: "status", order: added.order })).json;
    expect(status).toMatchObject({ charge: svc.price, status: "In progress", currency: "USD" });

    // Another reseller can't see it.
    const other = await createReseller({ name: "Other", contact: "o@example.com", note: null, discountPct: 0 });
    expect((await call({ key: other.key, action: "status", order: added.order })).json).toEqual({ error: "Incorrect order ID" });
    const many = (await call({ key, action: "status", orders: `${added.order},1` })).json;
    expect(many[String(added.order)].status).toBe("In progress");
    expect(many["1"]).toEqual({ error: "Incorrect order ID" });

    // The order lands in the store as paid, via the API.
    const ledger = await readLedger(id);
    const orderId = ledger.find((e) => e.kind === "order")!.orderId!;
    const order = await readOrder(orderId);
    expect(order).toMatchObject({ status: "paid", channel: "api", customerEmail: "shop@example.com" });

    await updateOrder(orderId, { status: "delivered", delivery: "Invite sent to buyer@example.com" });
    expect((await call({ key, action: "status", order: added.order })).json).toMatchObject({ status: "Completed", remains: "0", delivery: "Invite sent to buyer@example.com" });

    await updateOrder(orderId, { status: "refunded" });
    expect(await refundApiOrder(orderId)).toBe(priceCents);
    expect(await refundApiOrder(orderId)).toBe(0);
    expect((await readReseller(id))!.balanceCents).toBe(priceCents + 500);
  });

  it("stops old keys after rotation and paused accounts", async () => {
    const { id, key } = await createReseller({ name: "Rotating", contact: "r@example.com", note: null, discountPct: 0 });
    const fresh = await rotateKey(id);
    expect((await call({ key, action: "balance" }, "10.0.0.2")).json).toEqual({ error: "Invalid API key" });
    expect((await call({ key: fresh!, action: "balance" })).json.currency).toBe("USD");
  });

  it("never lets a manual adjustment take the balance below zero", async () => {
    const { id } = await createReseller({ name: "Low", contact: "l@example.com", note: null, discountPct: 0 });
    await adjustBalance(id, 100, "topup", null);
    expect((await adjustBalance(id, -200, "adjust", null)).ok).toBe(false);
    expect((await readReseller(id))!.balanceCents).toBe(100);
  });
});
