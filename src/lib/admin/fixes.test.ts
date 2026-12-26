import { randomBytes } from "node:crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { categorySchema, productSchema } from "@/lib/catalog/schema";
import { products } from "@/lib/catalog/seed";
import { all, run } from "@/lib/db/client";
import { purgeOldLogins, purgeOldSignIns, readSealedLogin, readSealedSignIn, saveSealedSignIn } from "@/lib/db/credentials";
import { countTopUps, createCryptoPayment, readTopUps, recordCryptoStatus, settleCryptoPayment } from "@/lib/db/crypto";
import { countOrders, insertOrder, orderStats, readOrder, readOrders, totalsByDay, updateOrder, type StoreRequest } from "@/lib/db/ops";
import { readCategories, readPageRedirects, writeCategory } from "@/lib/db/repo";
import { adjustBalance, createReseller, payOrderFromBalance, readReseller } from "@/lib/db/resellers";
import { siteSettingsSchema } from "@/lib/settings/schema";
import { openLoginAction, trackOrderAction } from "@/lib/store-actions";
import { closeTopUpAction, saveLoginAction, updateOrderAction } from "./actions";
import { checkForm, FIELD_NAMES } from "./check";
import { restockGroups } from "./restock";
import { dateTimeIn } from "./time";

// Signed in as the admin; the session itself is tested in admin.test.ts.
vi.mock("./auth", () => ({ requireAdmin: async () => undefined, signIn: vi.fn(), signOut: vi.fn() }));
vi.mock("next/server", () => ({ connection: async () => undefined, after: () => undefined }));
let ip = 0;
vi.mock("@/lib/ip", () => ({ clientIp: async () => `10.0.0.${ip}` }));
beforeEach(() => {
  ip += 1;
  process.env.CREDENTIALS_KEY = randomBytes(32).toString("base64");
});

const DAY = 86400_000;
const ago = (days: number) => new Date(Date.now() - days * DAY).toISOString();
const base = { channel: "email", customerName: "Asha", customerEmail: "asha@example.com", customerPhone: null, country: null, lines: [], subtotalCents: 500, discountCents: 0, totalCents: 500, coupon: null, note: null };
const account = async (cents: number) => {
  const { id } = await createReseller({ name: "Shop", contact: "shop@example.com", note: null, discountPct: 0 });
  if (cents) await adjustBalance(id, cents, "topup", null);
  return id;
};
const balance = async (id: number) => (await readReseller(id))!.balanceCents;

describe("cancelled orders paid from a balance", () => {
  it("take the money again when reopened, and only once", async () => {
    const id = await account(500);
    expect((await payOrderFromBalance({ ...base, resellerId: id, id: "F-1" })).ok).toBe(true);
    await updateOrderAction("F-1", { status: "cancelled" });
    expect(await balance(id)).toBe(500);
    const reopened = await updateOrderAction("F-1", { status: "delivered" });
    expect(reopened).toMatchObject({ ok: true, message: expect.stringContaining("taken from the customer's balance again") });
    await updateOrderAction("F-1", { status: "paid" });
    expect(await balance(id)).toBe(0);
    await updateOrderAction("F-1", { status: "refunded" });
    expect(await balance(id)).toBe(500);
  });
  it("can't be delivered for free once the returned money is spent", async () => {
    const id = await account(500);
    await payOrderFromBalance({ ...base, resellerId: id, id: "F-2" });
    await updateOrderAction("F-2", { status: "cancelled" });
    await adjustBalance(id, -400, "adjust", null);
    // Going through "new" first must not open a way around it.
    await updateOrderAction("F-2", { status: "new" });
    for (const status of ["paid", "delivered"]) expect((await updateOrderAction("F-2", { status })).ok).toBe(false);
    expect((await readOrder("F-2"))?.status).toBe("new");
    expect(await balance(id)).toBe(100);
  });
});

describe("order updates", () => {
  it("change only what was given, so a note can't undo a payment", async () => {
    await insertOrder({ ...base, id: "N-1" });
    await Promise.all([updateOrder("N-1", { adminNote: "call back" }), updateOrder("N-1", { status: "paid" })]);
    expect(await readOrder("N-1")).toMatchObject({ status: "paid", adminNote: "call back" });
    await updateOrder("N-1", { delivery: "code" });
    expect(await readOrder("N-1")).toMatchObject({ status: "paid", adminNote: "call back", delivery: "code" });
    expect(await updateOrder("missing", { status: "paid" })).toBeUndefined();
  });
  it("page through every order, with search", async () => {
    for (let i = 0; i < 7; i++) await insertOrder({ ...base, id: `PG-${i}`, customerName: "Pager" });
    const pages = await Promise.all([0, 3, 6].map((offset) => readOrders({ q: "Pager", limit: 3, offset })));
    expect(pages.map((p) => p.length)).toEqual([3, 3, 1]);
    expect(new Set(pages.flat().map((o) => o.id)).size).toBe(7);
    expect(await countOrders({ q: "Pager" })).toBe(7);
    expect(await countOrders({ q: "Pager", status: "paid" })).toBe(0);
  });
  it("count part-paid crypto orders as needing a check", async () => {
    const before = (await orderStats()).toCheck;
    await insertOrder({ ...base, id: "C-1", channel: "crypto" });
    await createCryptoPayment({ ref: "C-1", kind: "order", orderId: "C-1", resellerId: null, amountCents: 500 });
    await recordCryptoStatus("C-1", { status: "partially_paid", paymentId: "1", payCurrency: "usdttrc20", paidAmount: "4" });
    expect((await orderStats()).toCheck).toBe(before + 1);
    await updateOrder("C-1", { status: "paid" });
    expect((await orderStats()).toCheck).toBe(before);
  });
});

describe("logins of new ready accounts", () => {
  it("are shown only after delivery, only to the right customer, and never stored in plain text", async () => {
    await insertOrder({ ...base, id: "L-1", account: "New ready account (we create one)" });
    expect((await saveLoginAction("L-1", "Email: new@x.com\nPassword: s3cret", false)).ok).toBe(true);
    expect((await readSealedLogin("L-1"))!.sealed).not.toContain("s3cret");
    expect(await trackOrderAction("L-1", "asha@example.com")).toMatchObject({ order: { hasLogin: false } });
    expect((await openLoginAction("L-1", "asha@example.com")).ok).toBe(false);

    await updateOrderAction("L-1", { status: "delivered" });
    const tracked = await trackOrderAction("L-1", "asha@example.com");
    expect(tracked).toMatchObject({ order: { hasLogin: true } });
    expect(JSON.stringify(tracked)).not.toContain("s3cret");
    expect((await openLoginAction("L-1", "someone@else.com")).ok).toBe(false);
    expect((await readSealedLogin("L-1"))!.seenAt).toBeNull();
    expect(await openLoginAction("l-1", "Asha@Example.com")).toEqual({ ok: true, text: "Email: new@x.com\nPassword: s3cret" });
    expect((await readSealedLogin("L-1"))!.seenAt).not.toBeNull();

    await updateOrderAction("L-1", { status: "refunded" });
    expect(await readSealedLogin("L-1")).toBeUndefined();
    expect((await saveLoginAction("L-1", "again", true)).ok).toBe(false);
  });
  it("limits guessing", async () => {
    for (let i = 0; i < 10; i++) await openLoginAction("L-404", "a@b.co");
    expect(await openLoginAction("L-404", "a@b.co")).toMatchObject({ ok: false, error: expect.stringContaining("Too many") });
  });
});

it("the daily clean-up deletes only overdue passwords and logins", async () => {
  for (const id of ["K-old", "K-new"]) {
    await insertOrder({ ...base, id });
    await saveSealedSignIn(id, "sealed");
    await saveLoginAction(id, "login", false);
  }
  await run("UPDATE order_credentials SET created_at = ? WHERE order_id = 'K-old'", [ago(8)]);
  await run("UPDATE order_logins SET created_at = ? WHERE order_id = 'K-old'", [ago(31)]);
  expect(await readSealedLogin("K-old")).toBeUndefined(); // hidden even before the clean-up runs
  expect(await Promise.all([purgeOldSignIns(), purgeOldLogins()])).toEqual([1, 1]);
  expect(await readSealedSignIn("K-old")).toBeUndefined();
  expect(await readSealedSignIn("K-new")).toBeDefined();
  expect(await readSealedLogin("K-new")).toBeDefined();
});

describe("stuck crypto top-ups", () => {
  it("are listed and credited once, even if a confirmation arrives later", async () => {
    const id = await account(0);
    const topUp = async (ref: string, status: string) => {
      await createCryptoPayment({ ref, kind: "topup", orderId: null, resellerId: id, amountCents: 1000 });
      await recordCryptoStatus(ref, { status, paymentId: "9", payCurrency: "btc", paidAmount: "0.1" });
    };
    await topUp("T-part", "partially_paid");
    await topUp("T-slow", "confirming");
    await topUp("T-wait", "waiting");
    expect((await readTopUps({ stuck: true, limit: 50 })).map((t) => t.ref)).toEqual(["T-part"]);
    await run("UPDATE crypto_payments SET updated_at = ? WHERE ref IN ('T-slow', 'T-wait')", [ago(2)]);
    expect(await countTopUps(true)).toBe(2);
    expect((await readTopUps({ resellerId: id, limit: 50 })).filter((t) => t.stuck).map((t) => t.ref).sort()).toEqual(["T-part", "T-slow"]);

    expect(await closeTopUpAction("T-part", 940)).toMatchObject({ ok: true });
    expect((await closeTopUpAction("T-part", 940)).ok).toBe(false);
    expect(await settleCryptoPayment("T-part")).toEqual({ applied: false });
    expect(await balance(id)).toBe(940);
    expect(await closeTopUpAction("T-slow", 0)).toMatchObject({ ok: true, message: "Closed. Nothing was added." });
    expect((await closeTopUpAction("T-wait", 100)).ok).toBe(false);
    expect((await closeTopUpAction("T-wait", -5)).ok).toBe(false);
    expect(await balance(id)).toBe(940);
  });
});

it("renamed categories keep their old address, without chains", async () => {
  const [c] = await readCategories();
  await writeCategory({ ...c, slug: "second" }, c.slug);
  await writeCategory({ ...c, slug: "third" }, "second");
  expect((await readPageRedirects()).category).toEqual({ [c.slug]: "third", second: "third" });
  await writeCategory(c, "third");
  expect((await readPageRedirects()).category).toEqual({ second: c.slug, third: c.slug });
});

describe("plain error messages", () => {
  const product = { ...products[0], badge: undefined, seoTitle: undefined, seoDescription: undefined, active: true };
  it("name the field and the row", () => {
    const r = checkForm(productSchema, { ...product, title: "", brand: "x".repeat(41), plans: [product.plans[0], { ...product.plans[0], label: "", months: undefined }], faqs: [{ q: "Is it safe?", a: "" }], steps: ["ok", ""] }, FIELD_NAMES.product);
    expect(r).toEqual({ ok: false, errors: { title: "Enter a product name.", brand: "Brand name can be at most 40 characters.", plans: "Plan 2: Plan name is required", faqs: "Question 1: Enter an answer.", steps: "Step 2: Enter some text." } });
  });
  it("never show zod's own wording for empty forms", () => {
    const forms = [checkForm(productSchema, { plans: [{}], faqs: [{}], delivery: {}, art: {} }, FIELD_NAMES.product), checkForm(categorySchema, {}, FIELD_NAMES.category), checkForm(siteSettingsSchema, { contact: {}, home: {}, socials: [{ label: "", url: "x" }], replyMinutes: 0.5 }, FIELD_NAMES.settings, true)];
    for (const f of forms) expect(JSON.stringify(f)).not.toMatch(/expected|Invalid input|>=|Too (small|big)/);
    expect(forms[2]).toMatchObject({ errors: { socials: "Profile 1: Enter a profile name.", replyMinutes: "Reply time must be a whole number." } });
  });
});

it("restock alerts follow the plan the customer wants", () => {
  const p = products[0];
  const plans = [{ ...p.plans[0], label: "1 month", inStock: true }, { ...p.plans[0], id: "b", label: "12 months", inStock: false }];
  const alert = (product: string) => ({ id: 1, kind: "restock", product, productSlug: p.slug, contact: "a@b.co", status: "open" }) as StoreRequest;
  const groups = restockGroups([alert(`${p.title} — 12 months`), alert(`${p.title} — 1 month`), alert(`${p.title} — 1 month`), alert(`${p.title} — 2 years`)], [{ product: { ...p, plans }, active: true }]);
  expect(groups.map((g) => [g.state, g.requests.length])).toEqual([["back", 2], ["out", 1], ["gone", 1]]);
});

it("shows times and days in the store's time zone", () => {
  expect(dateTimeIn("2026-12-25T20:00:00Z", "Asia/Kolkata")).toBe("26 Dec 2026, 01:30");
  expect(() => dateTimeIn("2026-12-25T20:00:00Z", "Not/AZone")).not.toThrow();
  const at = new Date("2026-12-25T21:00:00Z"); // already the 26th in India
  const days = totalsByDay([{ createdAt: "2026-12-25T20:00:00Z", status: "paid", totalCents: 500 }, { createdAt: "2026-12-25T10:00:00Z", status: "cancelled", totalCents: 900 }], 2, "Asia/Kolkata", at);
  expect(days).toEqual([{ date: "2026-12-25", orders: 0, paidCents: 0 }, { date: "2026-12-26", orders: 1, paidCents: 500 }]);
});

it("the clean-up address only answers the scheduler", async () => {
  const { POST } = await import("@/app/api/jobs/cleanup/route");
  const call = (headers: Record<string, string>) => POST(new Request("https://x.test/api/jobs/cleanup", { method: "POST", headers }));
  await insertOrder({ ...base, id: "K-job" });
  await saveSealedSignIn("K-job", "sealed");
  await run("UPDATE order_credentials SET created_at = ? WHERE order_id = 'K-job'", [ago(8)]);
  expect((await call({})).status).toBe(400);
  // Read directly: an overdue sign-in is already hidden from the admin before it's deleted.
  const stored = async () => (await all("SELECT order_id FROM order_credentials WHERE order_id = 'K-job'")).length;
  expect(await stored()).toBe(1);
  expect((await call({ "ce-type": "com.vercel.schedule.v1beta" })).status).toBe(200);
  expect(await stored()).toBe(0);
});
