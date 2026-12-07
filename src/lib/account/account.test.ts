import { describe, expect, it } from "vitest";
import { customerForEmail, consumeLoginCode, createSession, customerForSession, deleteSession, ordersForAccount, saveLoginCode } from "@/lib/db/customers";
import { readOrder } from "@/lib/db/ops";
import { adjustBalance, createReseller, openWallet, payOrderFromBalance, readLedger, readReseller, refundToBalance, walletForCustomer } from "@/lib/db/resellers";
import type { PricedLine } from "@/lib/orders/pricing";
import { cleanCode, hashCode, hashToken, looksLikeSessionToken, makeCode, makeSessionToken, normaliseEmail } from "./logic";

const line: PricedLine = { slug: "youtube-premium", title: "YouTube Premium", planId: "ytp-1", planLabel: "1 month", months: 1, unitCents: 499, qty: 1, totalCents: 499 };

function order(resellerId: number, id: string, totalCents = 499) {
  return { resellerId, id, customerName: "Asha", customerEmail: "Asha@Example.com", customerPhone: null, country: "India", lines: [line], subtotalCents: totalCents, discountCents: 0, totalCents, coupon: null, note: null };
}

describe("sign-in helpers", () => {
  it("normalises emails and codes", () => {
    expect(normaliseEmail("  Asha@Example.COM ")).toBe("asha@example.com");
    expect(normaliseEmail("not-an-email")).toBeNull();
    expect(cleanCode("123 456")).toBe("123456");
    expect(cleanCode("12345")).toBeNull();
  });
  it("makes 6-digit codes and random session tokens", async () => {
    for (let i = 0; i < 50; i++) expect(makeCode()).toMatch(/^\d{6}$/);
    const t = makeSessionToken();
    expect(looksLikeSessionToken(t)).toBe(true);
    expect(makeSessionToken()).not.toBe(t);
    expect(await hashToken(t)).toMatch(/^[0-9a-f]{64}$/);
  });
  it("ties a code hash to the email and the secret", async () => {
    const a = await hashCode("a@x.com", "123456", "secret-one-secret-one-secret-one");
    expect(await hashCode("b@x.com", "123456", "secret-one-secret-one-secret-one")).not.toBe(a);
    expect(await hashCode("a@x.com", "123456", "secret-two-secret-two-secret-two")).not.toBe(a);
  });
});

describe("sign-in codes and sessions", () => {
  it("accepts a right code once and expires old codes", async () => {
    await saveLoginCode("one@x.com", "hash-1");
    expect(await consumeLoginCode("one@x.com", "hash-1")).toBe("ok");
    expect(await consumeLoginCode("one@x.com", "hash-1")).toBe("expired");
    await saveLoginCode("old@x.com", "hash-2", Date.now() - 11 * 60_000);
    expect(await consumeLoginCode("old@x.com", "hash-2")).toBe("expired");
  });
  it("locks a code after five wrong guesses", async () => {
    await saveLoginCode("guess@x.com", "right");
    for (let i = 0; i < 4; i++) expect(await consumeLoginCode("guess@x.com", `wrong-${i}`)).toBe("wrong");
    expect(await consumeLoginCode("guess@x.com", "wrong-5")).toBe("locked");
    expect(await consumeLoginCode("guess@x.com", "right")).toBe("locked");
  });
  it("creates one customer per email and ends sessions", async () => {
    const a = await customerForEmail("same@x.com");
    expect((await customerForEmail("same@x.com")).id).toBe(a.id);
    await createSession(a.id, "token-hash");
    expect((await customerForSession("token-hash"))?.email).toBe("same@x.com");
    await deleteSession("token-hash");
    expect(await customerForSession("token-hash")).toBeUndefined();
  });
});

describe("account balance", () => {
  it("links an admin-created reseller with the same email instead of opening a second balance", async () => {
    const { id } = await createReseller({ name: "Shop", contact: "Owner@Shop.com", note: null, discountPct: 10 });
    const customer = await customerForEmail("owner@shop.com");
    expect((await openWallet(customer)).id).toBe(id);
    expect((await openWallet(customer)).id).toBe(id);
  });

  it("pays website orders from the balance, refuses when short, and refunds once", async () => {
    const customer = await customerForEmail("buyer@x.com");
    const wallet = await openWallet(customer);
    expect(wallet.keyPrefix).toBe("");
    expect((await payOrderFromBalance(order(wallet.id, "T-SHORT"))).ok).toBe(false);
    expect(await readOrder("T-SHORT")).toBeUndefined();

    await adjustBalance(wallet.id, 1000, "topup", null);
    const paid = await payOrderFromBalance(order(wallet.id, "T-PAID"));
    expect(paid).toEqual({ ok: true, balanceCents: 501 });
    expect(await readOrder("T-PAID")).toMatchObject({ status: "paid", channel: "balance", customerEmail: "asha@example.com" });
    expect((await readLedger(wallet.id))[0]).toMatchObject({ kind: "order", amountCents: -499, orderId: "T-PAID" });

    // Listed in the account even though it was delivered to another email.
    expect((await ordersForAccount(customer.email, wallet.id)).map((o) => o.id)).toContain("T-PAID");
    expect((await ordersForAccount("someone-else@x.com", null)).map((o) => o.id)).not.toContain("T-PAID");

    expect(await refundToBalance("T-PAID")).toBe(499);
    expect(await refundToBalance("T-PAID")).toBe(0);
    expect((await readReseller(wallet.id))!.balanceCents).toBe(1000);
    expect((await walletForCustomer(customer.id))!.id).toBe(wallet.id);
  });
});
