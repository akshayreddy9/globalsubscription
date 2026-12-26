import { randomBytes } from "node:crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { POST as paymentNotice } from "@/app/api/payments/nowpayments/route";
import { saveLoginAction, updateOrderAction } from "@/lib/admin/actions";
import { renderMail } from "@/lib/account/email";
import { createCryptoPayment } from "@/lib/db/crypto";
import { insertOrder, readOrder } from "@/lib/db/ops";
import { customerMail, updateFor } from "@/lib/order-emails";
import { signIpn } from "@/lib/payments/crypto";
import { requestAction } from "@/lib/store-actions";

type Sent = { to: string; replyTo?: string; from: string; subject: string; text: string; html: string };
const box = vi.hoisted(() => ({ sent: [] as Sent[], fail: false, jobs: [] as (() => unknown)[] }));

vi.mock("nodemailer", () => ({
  default: {
    createTransport: () => ({
      sendMail: async (m: Sent) => {
        if (box.fail) throw new Error("refused");
        box.sent.push(m);
      },
    }),
  },
}));
vi.mock("next/server", () => ({ connection: async () => undefined, after: (job: () => unknown) => void box.jobs.push(job) }));
vi.mock("@/lib/admin/auth", () => ({ requireAdmin: async () => undefined, signIn: vi.fn(), signOut: vi.fn() }));
vi.mock("@/lib/ip", () => ({ clientIp: async () => "10.1.0.1" }));
vi.mock("@/lib/payments/nowpayments", () => ({ fetchPayment: async () => null }));

const TEAM = "support@suresubs.com";
const SECRET = "ipn-test";
/** Runs what the site does after answering, and returns the emails sent since the last call. */
async function mails(): Promise<Sent[]> {
  for (const job of box.jobs.splice(0)) await job();
  return box.sent.splice(0);
}
const line = { slug: "netflix", planId: "a", title: "Netflix", planLabel: "1 month", qty: 1, unitCents: 500, totalCents: 500 };
const order = (id: string, over: Record<string, unknown> = {}) =>
  insertOrder({ id, channel: "crypto", customerName: "Asha", customerEmail: "asha@example.org", customerPhone: null, country: null, lines: [line] as never, subtotalCents: 500, discountCents: 0, totalCents: 500, coupon: null, note: "my secret note", ...over });
async function notice(body: Record<string, unknown>) {
  const res = await paymentNotice(new Request("https://x.test", { method: "POST", body: JSON.stringify(body), headers: { "x-nowpayments-sig": signIpn(body, SECRET) } }));
  expect(res.status).toBe(200);
}

beforeEach(() => {
  Object.assign(process.env, { SMTP_HOST: "h", SMTP_USER: TEAM, SMTP_PASS: "p", NOWPAYMENTS_API_KEY: "k", NOWPAYMENTS_IPN_SECRET: SECRET, CREDENTIALS_KEY: randomBytes(32).toString("base64") });
  Object.assign(box, { sent: [], fail: false, jobs: [] });
});

describe("order emails", () => {
  it("tells the customer when an order is delivered, without the login itself", async () => {
    await order("M-1");
    await saveLoginAction("M-1", "user: neo / pass: Hunter2!", false);
    expect(await mails()).toEqual([]);
    const res = await updateOrderAction("M-1", { status: "delivered" });
    expect(res).toMatchObject({ ok: true, message: expect.stringContaining("The customer was emailed.") });
    const [mail, ...rest] = await mails();
    expect(rest).toEqual([]);
    expect(mail).toMatchObject({ to: "asha@example.org", subject: expect.stringContaining("M-1 is delivered") });
    expect(mail.from).toContain(TEAM);
    expect(mail.text).toContain("login for your new account");
    expect(mail.text).toContain(`/review?t=${(await readOrder("M-1"))!.reviewToken}`);
    expect(mail.text + mail.html).not.toMatch(/Hunter2|secret note/);
    // The same status again, or a note, sends nothing.
    await updateOrderAction("M-1", { status: "delivered" });
    await updateOrderAction("M-1", { adminNote: "x" });
    expect(await mails()).toEqual([]);
  });

  it("only emails for changes that matter to the customer", () => {
    expect(updateFor("new", "paid")).toBe("paid");
    expect(updateFor("delivered", "paid")).toBeNull();
    expect(updateFor("new", "awaiting_payment")).toBeNull();
    expect(updateFor("paid", "refunded")).toBe("refunded");
  });

  it("never emails a reseller's contact, and says so when an email fails", async () => {
    await order("M-2", { channel: "api" });
    expect(await updateOrderAction("M-2", { status: "delivered" })).toEqual({ ok: true, message: "Marked as delivered." });
    expect(await mails()).toEqual([]);
    await order("M-3");
    box.fail = true;
    vi.spyOn(console, "error").mockImplementationOnce(() => undefined);
    expect(await updateOrderAction("M-3", { status: "paid" })).toMatchObject({ ok: true, message: expect.stringContaining("couldn't be sent") });
    expect((await readOrder("M-3"))!.status).toBe("paid");
  });

  it("emails the customer and the team once when a crypto payment confirms", async () => {
    await order("M-4");
    await createCryptoPayment({ ref: "M-4", kind: "order", orderId: "M-4", resellerId: null, amountCents: 500 });
    const paid = { payment_id: 1, order_id: "M-4", payment_status: "finished", price_amount: 5, price_currency: "usd" };
    await notice(paid);
    const sent = await mails();
    expect(sent.map((m) => m.to)).toEqual(["asha@example.org", TEAM]);
    expect(sent[1]).toMatchObject({ subject: expect.stringContaining("Deliver order M-4"), replyTo: "asha@example.org" });
    expect(sent[1].text).not.toContain("secret note");
    await notice(paid);
    expect(await mails()).toEqual([]);
  });

  it("reports a part payment once, however often it is notified", async () => {
    await order("M-5");
    await createCryptoPayment({ ref: "M-5", kind: "order", orderId: "M-5", resellerId: null, amountCents: 500 });
    const part = { payment_id: 2, order_id: "M-5", payment_status: "partially_paid", price_amount: 5, price_currency: "usd", actually_paid: 4 };
    await notice(part);
    expect((await mails()).map((m) => m.to)).toEqual(["asha@example.org", TEAM]);
    await notice(part);
    expect(await mails()).toEqual([]);
  });

  it("sends the team new requests, with a reply going to the customer", async () => {
    const form = new FormData();
    for (const [k, v] of Object.entries({ kind: "request", product: "<b>Figma</b>", contact: "ben@example.org" })) form.set(k, v);
    expect(await requestAction(null, form)).toEqual({ ok: true });
    const [mail] = await mails();
    expect(mail).toMatchObject({ to: TEAM, replyTo: "ben@example.org" });
    expect(mail.html).not.toContain("<b>Figma");
  });

  it("sends nothing before email is set up", async () => {
    delete process.env.SMTP_PASS;
    await order("M-6");
    expect(await updateOrderAction("M-6", { status: "paid" })).toEqual({ ok: true, message: expect.not.stringContaining("email") });
    expect(await mails()).toEqual([]);
  });

  it("says where refunded money went", () => {
    const o = { id: "M-7", lines: [line] as never, totalCents: 500, reviewToken: null };
    expect(renderMail(customerMail("refunded", o, { toBalanceCents: 500 })).text).toContain("$5 was returned to your account balance");
    expect(renderMail(customerMail("cancelled", o)).text).toContain("If you've already paid");
  });
});
