import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { __resetForTests, db, one, run } from "@/lib/db/client";
import { createCryptoPayment, cryptoStatuses, readCryptoPayment, recordCryptoStatus, settleCryptoPayment } from "@/lib/db/crypto";
import { createReseller } from "@/lib/db/resellers";
import { coinLabel } from "./labels";
import { cryptoConfig, outcomeFor, signIpn, sortDeep, verifyIpn } from "./crypto";

const SECRET = "test-ipn-secret";

describe("crypto config", () => {
  it("is off until both the API key and the IPN secret are set", () => {
    expect(cryptoConfig({})).toBeNull();
    expect(cryptoConfig({ NOWPAYMENTS_API_KEY: "k" })).toBeNull();
    expect(cryptoConfig({ NOWPAYMENTS_API_KEY: "k", NOWPAYMENTS_IPN_SECRET: " " })).toBeNull();
    expect(cryptoConfig({ NOWPAYMENTS_API_KEY: "k", NOWPAYMENTS_IPN_SECRET: "s" })?.baseUrl).toBe("https://api.nowpayments.io/v1");
    expect(cryptoConfig({ NOWPAYMENTS_API_KEY: "k", NOWPAYMENTS_IPN_SECRET: "s", NOWPAYMENTS_SANDBOX: "1" })?.baseUrl).toBe("https://api-sandbox.nowpayments.io/v1");
  });
});

describe("coin names", () => {
  it("are readable", () => {
    expect(["usdttrc20", "usdcmatic", "btc", null].map(coinLabel)).toEqual(["USDT (TRC20)", "USDC (MATIC)", "BTC", ""]);
  });
});

describe("IPN signatures", () => {
  const payload = { payment_status: "finished", order_id: "NK-AB234", price_amount: 12.5, price_currency: "usd", fee: { depositFee: 1, currency: "usdt" } };

  it("sorts keys at every level, keeping array order", () => {
    expect(JSON.stringify(sortDeep({ b: 1, a: { d: [3, { z: 1, y: 2 }], c: 2 } }))).toBe('{"a":{"c":2,"d":[3,{"y":2,"z":1}]},"b":1}');
  });

  it("accepts a correctly signed body, whatever its key order", () => {
    const sig = signIpn(payload, SECRET);
    const reordered = JSON.stringify({ price_currency: "usd", fee: { currency: "usdt", depositFee: 1 }, order_id: "NK-AB234", price_amount: 12.5, payment_status: "finished" });
    const v = verifyIpn(reordered, sig, SECRET);
    expect(v.ok).toBe(true);
    expect(v.ok && v.payload.order_id).toBe("NK-AB234");
    expect(verifyIpn(reordered, sig.toUpperCase(), SECRET).ok).toBe(true);
  });

  it("rejects tampering, the wrong secret and junk", () => {
    const sig = signIpn(payload, SECRET);
    expect(verifyIpn(JSON.stringify({ ...payload, price_amount: 1250 }), sig, SECRET).ok).toBe(false);
    expect(verifyIpn(JSON.stringify(payload), signIpn(payload, "other"), SECRET).ok).toBe(false);
    expect(verifyIpn(JSON.stringify(payload), null, SECRET).ok).toBe(false);
    expect(verifyIpn(JSON.stringify(payload), "abc", SECRET).ok).toBe(false);
    expect(verifyIpn("not json", sig, SECRET).ok).toBe(false);
    expect(verifyIpn("[1,2]", signIpn([1, 2], SECRET), SECRET).ok).toBe(false);
  });
});

describe("when a payment counts", () => {
  const expected = { ref: "NK-AB234", amountCents: 1250 };
  const base = { order_id: "NK-AB234", price_amount: 12.5, price_currency: "usd" };

  it("only 'finished' with the right order, amount and currency is paid", () => {
    expect(outcomeFor({ ...base, payment_status: "finished" }, expected)).toBe("paid");
    expect(outcomeFor({ ...base, price_amount: "12.50", payment_status: "finished" }, expected)).toBe("paid");
    for (const s of ["waiting", "confirming", "confirmed", "sending", undefined]) expect(outcomeFor({ ...base, payment_status: s }, expected)).toBe("pending");
    expect(outcomeFor({ ...base, payment_status: "partially_paid" }, expected)).toBe("partial");
    for (const s of ["failed", "expired", "refunded"]) expect(outcomeFor({ ...base, payment_status: s }, expected)).toBe("failed");
  });

  it("never counts a second transfer to a used address as full payment", () => {
    // NOWPayments repeats the full price on a re-deposit and may call it finished for any amount.
    const again = { ...base, payment_id: 2, parent_payment_id: 1 };
    expect(outcomeFor({ ...again, payment_status: "finished", actually_paid: 0.01 }, expected)).toBe("redeposit");
    expect(outcomeFor({ ...again, payment_status: "partially_paid" }, expected)).toBe("redeposit");
    expect(outcomeFor({ ...again, payment_status: "confirming" }, expected)).toBe("pending");
    for (const none of [null, undefined, "", 0, 2]) expect(outcomeFor({ ...again, parent_payment_id: none, payment_status: "finished" }, expected)).toBe("paid");
  });

  it("refuses a finished payment that doesn't match what we asked for", () => {
    expect(outcomeFor({ ...base, payment_status: "finished", price_amount: 1 }, expected)).toBe("mismatch");
    expect(outcomeFor({ ...base, payment_status: "finished", price_currency: "eur" }, expected)).toBe("mismatch");
    expect(outcomeFor({ ...base, payment_status: "finished", order_id: "NK-OTHER" }, expected)).toBe("mismatch");
    expect(outcomeFor({ ...base, payment_status: "finished", price_amount: "abc" }, expected)).toBe("mismatch");
  });
});

describe("applying payments once", () => {
  let dir = "";
  beforeAll(() => {
    dir = mkdtempSync(join(tmpdir(), "crypto-test-"));
    __resetForTests(`file:${join(dir, "test.db").replace(/\\/g, "/")}`);
  });
  afterAll(async () => {
    (await db()).close();
    __resetForTests();
    try {
      rmSync(dir, { recursive: true, force: true });
    } catch {
      // Windows can keep the file locked a moment longer; it's only a temp folder.
    }
  });

  it("marks an order paid exactly once", async () => {
    const t = new Date().toISOString();
    await run(
      "INSERT INTO orders (id, created_at, updated_at, status, channel, customer_name, customer_email, lines, subtotal_cents, total_cents) VALUES ('NK-PAY01', ?, ?, 'new', 'crypto', 'A', 'a@example.com', '[]', 1250, 1250)",
      [t, t],
    );
    await createCryptoPayment({ ref: "NK-PAY01", kind: "order", orderId: "NK-PAY01", resellerId: null, amountCents: 1250 });
    await recordCryptoStatus("NK-PAY01", { status: "finished", paymentId: "123", payCurrency: "usdttrc20", paidAmount: "12.6" });

    expect(await settleCryptoPayment("NK-PAY01")).toEqual({ applied: true, kind: "order", orderOpen: true });
    expect(await settleCryptoPayment("NK-PAY01")).toEqual({ applied: false });
    expect((await one<{ status: string }>("SELECT status FROM orders WHERE id = 'NK-PAY01'"))?.status).toBe("paid");
    const p = await readCryptoPayment("NK-PAY01");
    expect(p?.settled).toBe(true);
    expect(p?.payCurrency).toBe("usdttrc20");
    // Late notifications can't change a settled payment.
    await recordCryptoStatus("NK-PAY01", { status: "expired", paymentId: null, payCurrency: null, paidAmount: null });
    expect((await readCryptoPayment("NK-PAY01"))?.status).toBe("finished");
  });

  it("leaves a cancelled order alone and flags it for a refund", async () => {
    const t = new Date().toISOString();
    await run(
      "INSERT INTO orders (id, created_at, updated_at, status, channel, customer_name, customer_email, lines, subtotal_cents, total_cents) VALUES ('NK-PAY02', ?, ?, 'cancelled', 'crypto', 'A', 'a@example.com', '[]', 900, 900)",
      [t, t],
    );
    await createCryptoPayment({ ref: "NK-PAY02", kind: "order", orderId: "NK-PAY02", resellerId: null, amountCents: 900 });
    expect(await settleCryptoPayment("NK-PAY02")).toEqual({ applied: true, kind: "order", orderOpen: false });
    const row = await one<{ status: string; admin_note: string }>("SELECT status, admin_note FROM orders WHERE id = 'NK-PAY02'");
    expect(row?.status).toBe("cancelled");
    expect(row?.admin_note).toContain("Crypto payment arrived");
  });

  it("credits a balance top-up exactly once, with a ledger entry", async () => {
    const { id } = await createReseller({ name: "w", contact: "w@example.com", note: null, discountPct: 0 });
    await createCryptoPayment({ ref: "TU-TEST1", kind: "topup", orderId: null, resellerId: id, amountCents: 2500 });
    const first = await settleCryptoPayment("TU-TEST1");
    expect(first).toEqual({ applied: true, kind: "topup", balanceCents: 2500 });
    expect(await settleCryptoPayment("TU-TEST1")).toEqual({ applied: false });
    expect((await one<{ b: number }>("SELECT balance_cents AS b FROM resellers WHERE id = ?", [id]))?.b).toBe(2500);
    expect((await one<{ n: number }>("SELECT COUNT(*) AS n FROM reseller_ledger WHERE reseller_id = ? AND kind = 'topup'", [id]))?.n).toBe(1);
  });

  it("keeps a part payment on record when another attempt expires, and still settles a full one", async () => {
    await createCryptoPayment({ ref: "SS-PART1", kind: "order", orderId: "SS-PART1", resellerId: null, amountCents: 249 });
    await recordCryptoStatus("SS-PART1", { status: "partially_paid", paymentId: "1", payCurrency: "usdttrc20", paidAmount: "2.4" });
    await recordCryptoStatus("SS-PART1", { status: "expired", paymentId: "2", payCurrency: "btc", paidAmount: "0" });
    expect(await readCryptoPayment("SS-PART1")).toMatchObject({ status: "partially_paid", paymentId: "1", paidAmount: "2.4", settled: false });
    expect(await cryptoStatuses(["SS-PART1", "SS-NONE"])).toEqual({ "SS-PART1": "partially_paid" });
    await recordCryptoStatus("SS-PART1", { status: "redeposit", paymentId: null, payCurrency: null, paidAmount: null });
    expect(await readCryptoPayment("SS-PART1")).toMatchObject({ status: "redeposit", paymentId: "1", paidAmount: "2.4" });
    await recordCryptoStatus("SS-PART1", { status: "finished", paymentId: "3", payCurrency: "usdttrc20", paidAmount: "2.49" });
    expect(await settleCryptoPayment("SS-PART1")).toMatchObject({ applied: true });
  });

  it("ignores payments it doesn't know", async () => {
    expect(await settleCryptoPayment("NK-NOPE")).toEqual({ applied: false });
  });
});
