import { randomBytes } from "node:crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { POST as paymentNotice } from "@/app/api/payments/nowpayments/route";
import { POST as api } from "@/app/api/v2/route";
import { adjustResellerBalanceAction, closeTopUpAction, revealSignInAction } from "@/lib/admin/actions";
import { run } from "@/lib/db/client";
import { readSealedSignIn } from "@/lib/db/credentials";
import { createCryptoPayment } from "@/lib/db/crypto";
import { countOrders, insertOrder, readOrders, readRequests } from "@/lib/db/ops";
import { adjustBalance, apiOrderFor, createReseller, readReseller } from "@/lib/db/resellers";
import { signIpn } from "@/lib/payments/crypto";
import { contactAction, placeOrderAction } from "@/lib/store-actions";
import { readProducts } from "@/lib/db/repo";

type Sent = { to: string; subject: string; text: string; html: string; replyTo?: string };
const box = vi.hoisted(() => ({ sent: [] as Sent[], jobs: [] as (() => unknown)[], ip: 0 }));

vi.mock("nodemailer", () => ({ default: { createTransport: () => ({ sendMail: async (m: Sent) => void box.sent.push(m) }) } }));
vi.mock("next/server", () => ({ connection: async () => undefined, after: (job: () => unknown) => void box.jobs.push(job) }));
vi.mock("next/cache", () => ({ updateTag: () => undefined, revalidateTag: () => undefined, refresh: () => undefined, cacheTag: () => undefined, cacheLife: () => undefined }));
vi.mock("@/lib/admin/auth", () => ({ requireAdmin: async () => undefined, signIn: vi.fn(), signOut: vi.fn() }));
vi.mock("@/lib/ip", () => ({ clientIp: async () => `10.9.0.${box.ip++}` }));
vi.mock("@/lib/payments/nowpayments", () => ({ fetchPayment: async () => null }));

const TEAM = "support@suresubs.com";
const SECRET = "ipn-test";
async function mails(): Promise<Sent[]> {
  for (const job of box.jobs.splice(0)) await job();
  return box.sent.splice(0);
}
async function notice(body: Record<string, unknown>) {
  await paymentNotice(new Request("https://x.test", { method: "POST", body: JSON.stringify(body), headers: { "x-nowpayments-sig": signIpn(body, SECRET) } }));
}
async function call(params: Record<string, string>, query = ""): Promise<Record<string, unknown>> {
  const res = await api(new Request(`https://x.test/api/v2${query}`, { method: "POST", body: new URLSearchParams(params), headers: { "content-type": "application/x-www-form-urlencoded" } }));
  return (await res.json()) as Record<string, unknown>;
}

beforeEach(() => {
  Object.assign(process.env, { SMTP_HOST: "h", SMTP_USER: TEAM, SMTP_PASS: "p", NOWPAYMENTS_API_KEY: "k", NOWPAYMENTS_IPN_SECRET: SECRET, CREDENTIALS_KEY: randomBytes(32).toString("base64") });
  Object.assign(box, { sent: [], jobs: [] });
});

describe("checkout sign-ins", () => {
  it("keeps one per service, sealed, and out of every email", async () => {
    const products = (await readProducts()).map((r) => r.product).filter((p) => p.plans[0].inStock).slice(0, 2);
    const signIn = products.map((p, i) => ({ service: p.title, login: `user${i}@example.org`, password: `Pass-${i}!` }));
    const placed = await placeOrderAction({
      lines: products.map((p) => ({ slug: p.slug, planId: p.plans[0].id, qty: 1 })),
      channel: "email",
      customer: { name: "Asha", email: "asha@example.org", account: `Own account: ${signIn.map((s) => `${s.service}: ${s.login}`).join("; ")}` },
      signIn,
    });
    if (!placed.ok) throw new Error(placed.error);
    expect(await revealSignInAction(placed.orderId)).toEqual({ ok: true, details: signIn });
    expect((await readSealedSignIn(placed.orderId))!.sealed).not.toContain("Pass-");
    expect(JSON.stringify(await mails())).not.toContain("Pass-");
    // Found in the admin by the second account.
    expect((await readOrders({ q: "user1@example.org" })).map((o) => o.id)).toEqual([placed.orderId]);
  });

  it("are not shown past their keep time, even before the daily clean-up", async () => {
    await run("INSERT INTO order_credentials (order_id, sealed, created_at) VALUES ('OLD-1', 'x', ?)", [new Date(Date.now() - 8 * 86400_000).toISOString()]);
    expect(await readSealedSignIn("OLD-1")).toBeUndefined();
  });
});

describe("reseller orders with a sign-in", () => {
  it("seals the password, and takes nothing when it is sent the wrong way", async () => {
    const { id, key } = await createReseller({ name: "Panel", contact: "@panel", note: null, discountPct: 0 });
    await adjustBalance(id, 50_000, "topup", null);
    const [svc] = (await call({ key, action: "services" })) as unknown as { service: number }[];
    const add = { key, action: "add", service: String(svc.service), link: "buyer@example.org" };
    expect((await call(add, "?password=Leak1")).error).toMatch(/POST body/);
    expect((await call({ ...add, backup_code: "123" })).error).toMatch(/password/);
    delete process.env.CREDENTIALS_KEY;
    expect((await call({ ...add, password: "Hunter2!" })).error).toMatch(/can't be accepted/);
    expect((await readReseller(id))!.balanceCents).toBe(50_000);

    process.env.CREDENTIALS_KEY = randomBytes(32).toString("base64");
    await call({ ...add, password: "Hunter2!", backup_code: "1234" });
    const [order] = await readOrders({ q: "buyer@example.org" });
    expect(await apiOrderFor(order.id)).toMatchObject({ link: "buyer@example.org" });
    expect(await revealSignInAction(order.id)).toEqual({ ok: true, details: [{ login: "buyer@example.org", password: "Hunter2!", backupCode: "1234" }] });
    expect(JSON.stringify(order)).not.toContain("Hunter2");
    expect(JSON.stringify(await mails())).not.toContain("Hunter2");

    // Still works without one, as before.
    const plain = await call({ ...add, link: "ref-77" });
    expect(plain.order).toBeTypeOf("number");
    expect(await readSealedSignIn((await readOrders({ q: "ref-77" }))[0].id)).toBeUndefined();
  });
});

describe("balance emails", () => {
  it("go out once when money is added or arrives short", async () => {
    const { id } = await createReseller({ name: "Neo", contact: "neo@example.org", note: null, discountPct: 0 });
    const top = (ref: string) => createCryptoPayment({ ref, kind: "topup", orderId: null, resellerId: id, amountCents: 2500 });
    await top("TU-A");
    const paid = { order_id: "TU-A", payment_id: 1, payment_status: "finished", price_amount: 25, price_currency: "usd", pay_amount: 25, actually_paid: 25, pay_currency: "usdttrc20" };
    await notice(paid);
    expect(await mails()).toMatchObject([{ to: "neo@example.org", subject: expect.stringContaining("$25 was added"), text: expect.stringContaining("Balance now: $25") }]);
    await notice(paid);
    expect(await mails()).toEqual([]);

    await top("TU-B");
    const part = { ...paid, order_id: "TU-B", payment_id: 2, payment_status: "partially_paid", actually_paid: 20 };
    await notice(part);
    const sent = await mails();
    expect(sent.filter((m) => m.to === "neo@example.org")).toMatchObject([{ subject: expect.stringContaining("Part of your balance payment") }]);
    await notice(part);
    expect((await mails()).filter((m) => m.to === "neo@example.org")).toEqual([]);

    expect(await closeTopUpAction("TU-B", 2000)).toMatchObject({ ok: true, message: expect.stringContaining("The customer was emailed.") });
    expect(await mails()).toMatchObject([{ to: "neo@example.org", text: expect.stringContaining("Balance now: $45") }]);
  });

  it("follow the team's own changes only when money is added, and need an email address", async () => {
    const { id } = await createReseller({ name: "Trin", contact: "trin@example.org", note: null, discountPct: 0 });
    expect(await adjustResellerBalanceAction(id, { amountCents: 1000, kind: "topup", note: "UPI ref" })).toMatchObject({ message: "Balance is now $10. The customer was emailed." });
    expect((await mails())[0].text).not.toContain("UPI ref");
    await adjustResellerBalanceAction(id, { amountCents: -200, kind: "adjust" });
    const phone = await createReseller({ name: "Phone", contact: "+15550100000", note: null, discountPct: 0 });
    expect(await adjustResellerBalanceAction(phone.id, { amountCents: 1000, kind: "topup" })).toMatchObject({ message: "Balance is now $10." });
    expect(await mails()).toEqual([]);
  });
});

it("the admin finds orders by product and plan", async () => {
  const line = { slug: "zed", planId: "z-1", title: "Zedflix", planLabel: "3 months", qty: 1, unitCents: 500, totalCents: 500 };
  await insertOrder({ id: "Z-1", channel: "crypto", customerName: "A", customerEmail: "a@example.org", customerPhone: null, country: null, lines: [line] as never, subtotalCents: 500, discountCents: 0, totalCents: 500, coupon: null, note: null });
  expect((await readOrders({ q: "zedflix 3" })).map((o) => o.id)).toEqual(["Z-1"]);
  expect(await countOrders({ q: "zedflix", status: "paid" })).toBe(0);
  expect(await countOrders({ q: "unitCents" })).toBe(0); // the stored field names are not searched
});

describe("contact form", () => {
  const form = (o: Record<string, string>) => {
    const f = new FormData();
    for (const [k, v] of Object.entries({ name: "Asha", email: "asha@example.org", order: "", message: "Where is my plan?", ...o })) f.set(k, v);
    return f;
  };
  it("saves the message for the admin and tells the team without its text", async () => {
    expect(await contactAction(null, form({ order: "SS-1" }))).toEqual({ ok: true });
    expect(await readRequests({ kind: "message" })).toMatchObject([{ product: "Asha · order SS-1", contact: "asha@example.org", note: "Where is my plan?", status: "open" }]);
    const [mail] = await mails();
    expect(mail).toMatchObject({ to: TEAM, replyTo: "asha@example.org" });
    expect(mail.text).not.toContain("Where is my plan");
  });
  it("refuses a bad email and quietly drops bots", async () => {
    expect(await contactAction(null, form({ email: "nope" }))).toMatchObject({ ok: false });
    expect(await contactAction(null, form({ website: "spam" }))).toEqual({ ok: true });
    expect(await readRequests({ kind: "message" })).toHaveLength(1);
    expect(await mails()).toEqual([]);
  });
});
