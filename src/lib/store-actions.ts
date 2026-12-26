"use server";

import { updateTag } from "next/cache";
import { after } from "next/server";
import { z } from "zod";
import { sendOrderConfirmation } from "@/lib/account/email";
import { cryptoPaymentForOrder } from "@/lib/db/crypto";
import { CRYPTO_REVIEW, cryptoEnabled } from "@/lib/payments/crypto";
import { openCryptoInvoice } from "@/lib/payments/checkout";
import { alertOrder, emailTeam } from "@/lib/order-emails";
import { absoluteUrl } from "@/lib/seo";
import { readProducts, readSettings } from "@/lib/db/repo";
import { allow, insertOrder, insertRequest, readOrder, readOrderByReviewToken, upsertReview } from "@/lib/db/ops";
import { currentCustomer } from "@/lib/account/session";
import { payOrderFromBalance, walletForCustomer } from "@/lib/db/resellers";
import { clientIp } from "@/lib/ip";
import { makeOrderId, priceCart, type PricedLine } from "@/lib/orders/pricing";
import { coinLabel } from "@/lib/payments/labels";
import { TAGS } from "@/lib/tags";
import { credentialsEnabled, seal, unsealText } from "@/lib/credentials";
import { markLoginSeen, purgeOldSignIns, readSealedLogin, saveSealedSignIn } from "@/lib/db/credentials";

/*
 * Public actions used by the storefront. Anything a visitor sends is validated and
 * rate-limited here; prices always come from the database, never from the browser.
 */

const HOUR = 3600_000;

const linesSchema = z.array(z.object({ slug: z.string().max(80), planId: z.string().max(60), qty: z.number().int().min(1).max(99) })).min(1).max(20);

/** Emails the customer their order number once the response has gone out (no-op until SMTP is set up). */
function confirmByEmail(storeName: string, orderId: string, to: string, lines: PricedLine[], totalCents: number, payment: "balance" | "crypto" | "request") {
  after(() =>
    sendOrderConfirmation({
      storeName,
      orderId,
      to,
      lines: lines.map((l) => ({ title: l.title, planLabel: l.planLabel, qty: l.qty, totalCents: l.totalCents })),
      totalCents,
      payment,
      trackUrl: absoluteUrl(`/track-order?order=${encodeURIComponent(orderId)}`),
    }).catch(() => false),
  );
}

async function pricedProducts() {
  return (await readProducts()).map((r) => r.product);
}

/* ---------- Orders ---------- */

const orderSchema = z.object({
  lines: linesSchema,
  channel: z.enum(["whatsapp", "telegram", "instagram", "email"]),
  /** Signed-in customers can pay from their account balance; the order is then saved as paid. */
  payWithBalance: z.boolean().optional(),
  /** Pay automatically in crypto on the NOWPayments page; the order is marked paid when it confirms. */
  payWithCrypto: z.boolean().optional(),
  customer: z.object({
    name: z.string().trim().min(1, "Enter your name").max(80),
    email: z.email({ message: "Enter a valid email" }).max(120),
    phone: z.string().trim().max(30).optional(),
    country: z.string().trim().max(60).optional(),
    note: z.string().trim().max(500).optional(),
    /** Which account to set the plan up on. Only an email is collected here — never a password. */
    account: z.string().trim().max(2000).optional(),
  }),
  /**
   * Sign-in details for "set up on my own account", one per service (or one for all): sealed before storage, never put in messages,
   * emails or notes (see lib/credentials.ts). Only accepted when encryption is configured.
   */
  signIn: z
    .array(
      z.object({
        service: z.string().trim().max(140).optional(),
        login: z.string().trim().min(3, "Enter the email or phone you sign in with").max(120),
        password: z.string().min(1, "Enter the account password").max(200),
        backupCode: z.string().trim().max(120).optional(),
      }),
    )
    .max(20)
    .optional(),
});

export type PlaceOrderResult =
  | { ok: true; orderId: string; lines: PricedLine[]; subtotalCents: number; discountCents: number; totalCents: number; coupon: string | null; paidFromBalance?: boolean; balanceCents?: number; payUrl?: string; payError?: string }
  | { ok: false; error: string };

export async function placeOrderAction(input: unknown): Promise<PlaceOrderResult> {
  const parsed = orderSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Check your details and try again." };
  if (!(await allow(`order:${await clientIp()}`, 10, HOUR))) return { ok: false, error: "Too many orders from this connection. Please message us directly." };

  const { lines, channel, customer, signIn } = parsed.data;
  const ownAccount = customer.account?.startsWith("Own account");
  if (credentialsEnabled() && ownAccount && !signIn?.length) return { ok: false, error: "Enter your account password so our team can sign in, or choose a new ready account." };
  // Seal before anything is saved, so the plain password never sits in a variable longer than needed.
  const sealedSignIn = credentialsEnabled() && ownAccount && signIn ? seal(signIn) : null;
  const keepSignIn = async (orderId: string) => {
    if (!sealedSignIn) return;
    try {
      await saveSealedSignIn(orderId, sealedSignIn);
      await purgeOldSignIns();
    } catch {
      // The order still stands; the team can ask for the sign-in in chat.
    }
  };
  const priced = priceCart(lines, await pricedProducts());
  if (!priced.ok) return priced;

  const settings = await readSettings();

  if (parsed.data.payWithBalance) {
    const account = await currentCustomer();
    if (!account) return { ok: false, error: "Please sign in again to pay from your balance." };
    const wallet = await walletForCustomer(account.id);
    if (!wallet || wallet.balanceCents < priced.totalCents) return { ok: false, error: "Your balance doesn't cover this order. Add balance or pay another way." };
    if (!wallet.active) return { ok: false, error: "Your balance is paused. Please message us." };
    for (let attempt = 0; attempt < 5; attempt++) {
      const id = makeOrderId(settings.orderPrefix);
      const paid = await payOrderFromBalance({
        resellerId: wallet.id,
        id,
        customerName: customer.name,
        customerEmail: customer.email,
        customerPhone: customer.phone || null,
        country: customer.country || null,
        lines: priced.lines,
        subtotalCents: priced.subtotalCents,
        discountCents: priced.discountCents,
        totalCents: priced.totalCents,
        coupon: priced.coupon,
        note: customer.note || null,
        account: customer.account || null,
      });
      if (paid.ok) {
        await keepSignIn(id);
        updateTag(TAGS.orders);
        confirmByEmail(settings.name, id, customer.email, priced.lines, priced.totalCents, "balance");
        after(() => alertOrder("deliver", id));
        return { ok: true, orderId: id, lines: priced.lines, subtotalCents: priced.subtotalCents, discountCents: priced.discountCents, totalCents: priced.totalCents, coupon: priced.coupon, paidFromBalance: true, balanceCents: paid.balanceCents };
      }
      if (paid.reason === "funds") return { ok: false, error: "Your balance doesn't cover this order. Add balance or pay another way." };
      if (paid.reason === "coupon_used_up") return { ok: false, error: "That code has just been fully used. Remove it to continue." };
    }
    return { ok: false, error: "We couldn't save your order. Please try again." };
  }

  const crypto = Boolean(parsed.data.payWithCrypto);
  if (crypto && !cryptoEnabled()) return { ok: false, error: "Crypto payments aren't available right now. Please refresh the page or message us." };

  for (let attempt = 0; attempt < 5; attempt++) {
    const id = makeOrderId(settings.orderPrefix);
    const saved = await insertOrder({
      id,
      channel: crypto ? "crypto" : channel,
      customerName: customer.name,
      customerEmail: customer.email,
      customerPhone: customer.phone || null,
      country: customer.country || null,
      lines: priced.lines,
      subtotalCents: priced.subtotalCents,
      discountCents: priced.discountCents,
      totalCents: priced.totalCents,
      coupon: priced.coupon,
      note: customer.note || null,
      account: customer.account || null,
    });
    if (saved.ok) {
      await keepSignIn(id);
      updateTag(TAGS.orders);
      confirmByEmail(settings.name, id, customer.email, priced.lines, priced.totalCents, crypto ? "crypto" : "request");
      // Crypto orders are announced once they are paid (see the payment notifications).
      if (!crypto) after(() => alertOrder("request", id));
      const base = { ok: true as const, orderId: id, lines: priced.lines, subtotalCents: priced.subtotalCents, discountCents: priced.discountCents, totalCents: priced.totalCents, coupon: priced.coupon };
      if (crypto) {
        // The order is saved either way; if the payment page can't open, the customer can pay from the tracking page.
        const pay = await openCryptoInvoice({
          ref: id,
          kind: "order",
          orderId: id,
          resellerId: null,
          amountCents: priced.totalCents,
          description: `${settings.name} order ${id}`,
          successPath: `/track-order?order=${encodeURIComponent(id)}&paid=crypto`,
          partialPath: `/track-order?order=${encodeURIComponent(id)}&paid=partial`,
          cancelPath: `/track-order?order=${encodeURIComponent(id)}`,
        });
        return pay.ok ? { ...base, payUrl: pay.url } : { ...base, payError: pay.error };
      }
      return { ok: true, orderId: id, lines: priced.lines, subtotalCents: priced.subtotalCents, discountCents: priced.discountCents, totalCents: priced.totalCents, coupon: priced.coupon };
    }
    if (saved.reason === "coupon_used_up") return { ok: false, error: "That code has just been fully used. Remove it to continue." };
  }
  return { ok: false, error: "We couldn't save your order. Please try again." };
}

/* ---------- Tracking ---------- */

/** Crypto statuses where a new payment page must not be offered (money is moving, or needs a human). */
const CRYPTO_BUSY = ["confirming", "confirmed", "sending", ...CRYPTO_REVIEW];

export type TrackResult =
  | { ok: true; order: { id: string; status: string; createdAt: string; updatedAt: string; deliveredAt: string | null; lines: PricedLine[]; totalCents: number; discountCents: number; reviewToken: string | null; crypto: { status: string; canPay: boolean; received: string | null } | null; /** A new account's login is ready to be shown (see openLoginAction). */ hasLogin: boolean } }
  | { ok: false; error: string };

/** `auto`: the page refreshing an order it already shows, which gets its own, larger allowance. */
export async function trackOrderAction(rawId: string, rawEmail: string, auto = false): Promise<TrackResult> {
  if (!(await allow(`${auto ? "trackauto" : "track"}:${await clientIp()}`, auto ? 120 : 20, HOUR))) return { ok: false, error: "Too many lookups. Please wait a little or message us." };
  const id = String(rawId ?? "").trim().toUpperCase().replace(/\s+/g, "");
  const email = String(rawEmail ?? "").trim().toLowerCase();
  if (!id || !email) return { ok: false, error: "Enter your order number and email." };
  const order = await readOrder(id);
  // Same message whether the order or the email is wrong, so order numbers can't be probed.
  if (!order || order.customerEmail !== email) return { ok: false, error: "We couldn't find an order with that number and email. Check both, or message us." };
  const pay = await cryptoPaymentForOrder(order.id);
  const open = order.status === "new" || order.status === "awaiting_payment";
  return {
    ok: true,
    order: {
      id: order.id,
      status: order.status,
      createdAt: order.createdAt,
      updatedAt: order.updatedAt,
      deliveredAt: order.deliveredAt,
      lines: order.lines,
      totalCents: order.totalCents,
      discountCents: order.discountCents,
      reviewToken: order.reviewToken,
      crypto: pay ? { status: pay.status, canPay: open && !pay.settled && cryptoEnabled() && !CRYPTO_BUSY.includes(pay.status), received: pay.paidAmount && Number(pay.paidAmount) > 0 ? `${pay.paidAmount} ${coinLabel(pay.payCurrency)}`.trim() : null } : null,
      hasLogin: order.status === "delivered" && Boolean(await readSealedLogin(order.id)),
    },
  };
}

/**
 * The login of a new ready account, for the customer who ordered it. Asked for with a click, and
 * only once the order is delivered; the order number and email must match, as for tracking.
 */
export async function openLoginAction(rawId: string, rawEmail: string): Promise<{ ok: true; text: string } | { ok: false; error: string }> {
  if (!(await allow(`login:${await clientIp()}`, 10, HOUR))) return { ok: false, error: "Too many tries. Please wait a little or message us." };
  const id = String(rawId ?? "").trim().toUpperCase();
  const order = id ? await readOrder(id) : undefined;
  if (!order || order.customerEmail !== String(rawEmail ?? "").trim().toLowerCase()) return { ok: false, error: "We couldn't find that order. Look it up again." };
  const row = order.status === "delivered" ? await readSealedLogin(order.id) : undefined;
  if (!row) return { ok: false, error: "These details are no longer here. Please message us." };
  try {
    const text = unsealText(row.sealed);
    await markLoginSeen(order.id);
    return { ok: true, text };
  } catch {
    return { ok: false, error: "We couldn't open these details. Please message us." };
  }
}

/** A fresh crypto payment page for an unpaid crypto order (e.g. the customer closed the first one). */
export async function cryptoPayLinkAction(rawId: string, rawEmail: string): Promise<{ ok: true; url: string } | { ok: false; error: string }> {
  if (!(await allow(`cryptolink:${await clientIp()}`, 10, HOUR))) return { ok: false, error: "Too many tries. Please wait a little or message us." };
  const id = String(rawId ?? "").trim().toUpperCase();
  const email = String(rawEmail ?? "").trim().toLowerCase();
  const order = id ? await readOrder(id) : undefined;
  if (!order || order.customerEmail !== email) return { ok: false, error: "We couldn't find that order. Look it up again." };
  const pay = await cryptoPaymentForOrder(order.id);
  if (!pay || pay.settled || (order.status !== "new" && order.status !== "awaiting_payment")) return { ok: false, error: "This order doesn't need a crypto payment." };
  if (CRYPTO_REVIEW.includes(pay.status)) return { ok: false, error: "Part of a payment arrived for this order. Please message us and we'll sort it out." };
  if (CRYPTO_BUSY.includes(pay.status)) return { ok: false, error: "Your payment is already confirming. It updates here automatically." };
  const settings = await readSettings();
  return openCryptoInvoice({
    ref: order.id,
    kind: "order",
    orderId: order.id,
    resellerId: null,
    amountCents: order.totalCents,
    description: `${settings.name} order ${order.id}`,
    successPath: `/track-order?order=${encodeURIComponent(order.id)}&paid=crypto`,
    partialPath: `/track-order?order=${encodeURIComponent(order.id)}&paid=partial`,
    cancelPath: `/track-order?order=${encodeURIComponent(order.id)}`,
  });
}

/* ---------- Reviews ---------- */

const reviewSchema = z.object({
  name: z.string().trim().min(1, "Enter the name to show").max(40),
  country: z.string().trim().max(40).optional(),
  reviews: z
    .array(z.object({ productSlug: z.string().max(80), rating: z.number().int().min(1, "Pick a star rating").max(5), body: z.string().trim().min(10, "Write at least a sentence (10+ characters)").max(1500) }))
    .min(1)
    .max(20),
});

export async function submitReviewAction(token: string, input: unknown): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!(await allow(`review:${await clientIp()}`, 20, HOUR))) return { ok: false, error: "Too many submissions. Please wait a little." };
  const order = await readOrderByReviewToken(String(token));
  if (!order) return { ok: false, error: "This review link isn't valid any more." };
  const parsed = reviewSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Check your review." };
  const bought = new Set(order.lines.map((l) => l.slug));
  for (const r of parsed.data.reviews) {
    // Only products that were actually in this order can be reviewed with its link.
    if (!bought.has(r.productSlug)) continue;
    await upsertReview({ productSlug: r.productSlug, orderId: order.id, name: parsed.data.name, country: parsed.data.country || null, rating: r.rating, body: r.body });
  }
  updateTag(TAGS.reviews);
  after(() => emailTeam({ subject: `New review for order ${order.id}`, text: ["A customer left a review. It shows on the store once you approve it."], button: { label: "Open reviews", url: absoluteUrl("/admin/reviews") } }, `review:${order.id}`));
  return { ok: true };
}

/* ---------- Contact form ---------- */

const messageSchema = z.object({
  name: z.string().trim().min(1, "Enter your name").max(80),
  email: z.email({ message: "Enter a valid email" }).max(120),
  order: z.string().trim().max(40).optional(),
  message: z.string().trim().min(5, "Write your message").max(2000),
});

/** Saves a message from the contact form for the admin's Requests page and tells the team. */
export async function contactAction(_prev: RequestResult, form: FormData): Promise<RequestResult> {
  // Honeypot: real visitors never fill the hidden "website" field.
  if (String(form.get("website") ?? "")) return { ok: true };
  const parsed = messageSchema.safeParse(Object.fromEntries(["name", "email", "order", "message"].map((k) => [k, String(form.get(k) ?? "")])));
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Check the form." };
  if (!(await allow(`contact:${await clientIp()}`, 10, HOUR))) return { ok: false, error: "Too many messages. Please wait a little or chat with us." };
  const { name, email, order, message } = parsed.data;
  const title = order ? `${name} · order ${order}` : name;
  await insertRequest({ kind: "message", product: title, productSlug: null, contact: email, country: null, note: message });
  after(() =>
    emailTeam({
      subject: `New message from ${name}`,
      // The message itself stays in the admin: customers sometimes write private details there.
      text: ["Someone wrote to you through the contact form. Read the message in the admin, and reply to this email to answer them."],
      items: [`From: ${name}, ${email}`, ...(order ? [`Order: ${order}`] : [])],
      button: { label: "Read the message", url: absoluteUrl("/admin/requests") },
      replyTo: email,
    }),
  );
  return { ok: true };
}

/* ---------- Requests & restock alerts ---------- */

const requestSchema = z.object({
  kind: z.enum(["request", "restock"]),
  product: z.string().trim().min(2, "Tell us which service").max(140),
  productSlug: z.string().max(80).optional(),
  contact: z.string().trim().min(5, "Add an email or WhatsApp number so we can reply").max(120),
  country: z.string().trim().max(60).optional(),
  note: z.string().trim().max(500).optional(),
});

export type RequestResult = { ok: true } | { ok: false; error: string } | null;

export async function requestAction(_prev: RequestResult, form: FormData): Promise<RequestResult> {
  // Honeypot: real visitors never fill the hidden "website" field.
  if (String(form.get("website") ?? "")) return { ok: true };
  if (!(await allow(`request:${await clientIp()}`, 10, HOUR))) return { ok: false, error: "Too many requests. Please wait a little or message us." };
  const get = (k: string) => {
    const v = form.get(k);
    return v === null || v === "" ? undefined : String(v);
  };
  const parsed = requestSchema.safeParse({ kind: get("kind"), product: get("product"), productSlug: get("productSlug"), contact: get("contact"), country: get("country"), note: get("note") });
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Check the form." };
  await insertRequest({ kind: parsed.data.kind, product: parsed.data.product, productSlug: parsed.data.productSlug ?? null, contact: parsed.data.contact, country: parsed.data.country ?? null, note: parsed.data.note ?? null });
  const { kind, product, contact, country, note } = parsed.data;
  after(() =>
    emailTeam({
      subject: kind === "restock" ? `Back-in-stock alert: ${product}` : `New request: ${product}`,
      text: [kind === "restock" ? "A customer wants to know when this is back in stock." : "A customer is asking for a service."],
      items: [`Product: ${product}`, `Contact: ${contact}`, ...(country ? [`Country: ${country}`] : []), ...(note ? [`Note: ${note}`] : [])],
      button: { label: "Open requests", url: absoluteUrl("/admin/requests") },
      replyTo: z.email().safeParse(contact).success ? contact : undefined,
    }),
  );
  return { ok: true };
}
