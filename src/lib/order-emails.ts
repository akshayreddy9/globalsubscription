import type { Order } from "@/lib/db/ops";
import { readSealedLogin } from "@/lib/db/credentials";
import { allow, readOrder } from "@/lib/db/ops";
import { readSettings } from "@/lib/db/repo";
import { ownerEmail, readReseller } from "@/lib/db/resellers";
import { formatUsd } from "@/lib/money";
import { absoluteUrl } from "@/lib/seo";
import { sendStoreMail, type StoreMail } from "@/lib/account/email";

/*
 * Emails about orders. Customers hear when their order moves on; the team hears, at the store's
 * support address, when something needs doing. Neither ever contains a password or login: those
 * stay encrypted on the site. Everything here is a no-op until SMTP is set up, and never throws.
 */

type Mail = Omit<StoreMail, "to" | "storeName">;
export type CustomerUpdate = "paid" | "partial" | "delivered" | "cancelled" | "refunded";

const DAY = 86400_000;
const itemLines = (o: Pick<Order, "lines">) => o.lines.map((l) => `${l.title} — ${l.planLabel}${l.qty > 1 ? ` × ${l.qty}` : ""}`);

/** Which email a status change deserves, if any. Correcting "Delivered" back to "Paid" sends nothing. */
export function updateFor(before: string, after: string): CustomerUpdate | null {
  if (before === after) return null;
  if (after === "paid") return before === "delivered" ? null : "paid";
  return after === "delivered" || after === "cancelled" || after === "refunded" ? after : null;
}

export function customerMail(kind: CustomerUpdate, order: Pick<Order, "id" | "lines" | "totalCents" | "reviewToken">, extra: { hasLogin?: boolean; toBalanceCents?: number } = {}): Mail {
  const track = { label: "See your order", url: absoluteUrl(`/track-order?order=${encodeURIComponent(order.id)}`) };
  const back = extra.toBalanceCents ? `${formatUsd(extra.toBalanceCents)} was returned to your account balance.` : null;
  switch (kind) {
    case "paid":
      return { subject: `Payment received for order ${order.id}`, text: ["We've received your payment, thank you! We're activating your order now.", "We'll email you again when it's delivered."], items: itemLines(order), button: track };
    case "partial":
      return { subject: `Part of your payment arrived for order ${order.id}`, text: ["Some of your crypto payment arrived, but less than the order total, so the order isn't paid yet.", "Your money isn't lost. Please reply to this email and we'll sort it out with you. Don't send a second payment before we answer."], items: [`Order total: ${formatUsd(order.totalCents)}`], button: track };
    case "delivered":
      return {
        subject: `Your order ${order.id} is delivered`,
        text: [
          "Your order has been delivered.",
          ...(extra.hasLogin ? ["The login for your new account is waiting on your order page. Open it with your order number and this email address."] : []),
          "If anything isn't working, just reply to this email.",
        ],
        items: itemLines(order),
        button: extra.hasLogin ? { ...track, label: "Open your login" } : track,
        link: order.reviewToken ? { label: "Happy with it? Leave a review", url: absoluteUrl(`/review?t=${order.reviewToken}`) } : undefined,
      };
    case "cancelled":
      return { subject: `Your order ${order.id} was cancelled`, text: ["Your order was cancelled.", back ?? "If you've already paid, reply to this email and we'll sort out your refund."], items: itemLines(order), button: track };
    case "refunded":
      return { subject: `Your order ${order.id} was refunded`, text: ["Your order was marked as refunded.", back ?? "If you have any questions about the refund, reply to this email."], items: itemLines(order), button: track };
  }
}

/** Sends the customer an update. Reseller API orders are skipped: resellers read the status through the API. */
export async function emailCustomer(kind: CustomerUpdate, order: Order, toBalanceCents = 0): Promise<"sent" | "failed" | "skipped"> {
  if (order.channel === "api") return "skipped";
  try {
    const hasLogin = kind === "delivered" && Boolean(await readSealedLogin(order.id));
    const { name } = await readSettings();
    return await sendStoreMail({ ...customerMail(kind, order, { hasLogin, toBalanceCents }), to: order.customerEmail, storeName: name });
  } catch (err) {
    console.error("[orders] Could not prepare an email:", err instanceof Error ? err.message : err);
    return "failed";
  }
}

/**
 * Tells the owner of a balance that money was added, or that a top-up arrived short. It goes to
 * the customer account that owns the balance, or else to the reseller's contact if it's an email.
 */
export async function emailBalance(kind: "added" | "partial", resellerId: number, cents: number, balanceCents = 0): Promise<"sent" | "failed" | "skipped"> {
  try {
    const owner = await ownerEmail(resellerId);
    const contact = owner ?? (await readReseller(resellerId))?.contact.trim() ?? "";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact)) return "skipped";
    const mail: Mail =
      kind === "added"
        ? { subject: `${formatUsd(cents)} was added to your balance`, text: ["Your payment arrived and your balance went up. You can use it for your next order right away."], items: [`Added: ${formatUsd(cents)}`, `Balance now: ${formatUsd(balanceCents)}`] }
        : { subject: "Part of your balance payment arrived", text: ["Some of your crypto payment arrived, but less than the amount you chose, so your balance hasn't gone up yet.", "Your money isn't lost. Please reply to this email and we'll sort it out with you. Don't send a second payment before we answer."], items: [`Amount you chose: ${formatUsd(cents)}`] };
    // Resellers without a website account have no balance page to open.
    const button = owner ? { label: "See your balance", url: absoluteUrl("/account") } : undefined;
    const { name } = await readSettings();
    return await sendStoreMail({ ...mail, button, to: contact, storeName: name });
  } catch (err) {
    console.error("[balance] Could not prepare an email:", err instanceof Error ? err.message : err);
    return "failed";
  }
}

/** Sends the team an alert. With `once`, the same alert goes out at most once a day. */
export async function emailTeam(mail: Mail, once?: string): Promise<void> {
  try {
    const { name, contact } = await readSettings();
    if (!contact.email || contact.email.endsWith("@example.com")) return;
    if (once && !(await allow(`mail:${once}`, 1, DAY))) return;
    await sendStoreMail({ ...mail, to: contact.email, storeName: name });
  } catch (err) {
    console.error("[team] Could not send an alert:", err instanceof Error ? err.message : err);
  }
}

const adminOrder = (id: string) => ({ label: "Open the order", url: absoluteUrl(`/admin/orders/${encodeURIComponent(id)}`) });

export type TeamOrderAlert = "deliver" | "request" | "partial" | "extra" | "closed";

export function teamOrderMail(kind: TeamOrderAlert, o: Order): Mail {
  const [subject, first] = {
    deliver: [`Deliver order ${o.id} (${formatUsd(o.totalCents)})`, "This order is paid and ready to deliver."],
    request: [`New order ${o.id} (${formatUsd(o.totalCents)})`, "A new order is waiting for you to send a payment link."],
    partial: [`Check the payment for order ${o.id}`, "Money arrived for this order, but not the exact amount, so it isn't marked as paid. Check it in NOWPayments."],
    extra: [`Second payment for order ${o.id}`, "Another transfer arrived for this order. Check the total in NOWPayments."],
    closed: [`Payment for closed order ${o.id}`, "A crypto payment arrived after this order was closed. Refund it in NOWPayments, or reopen the order."],
  }[kind];
  return {
    subject,
    text: [first],
    items: [
      ...itemLines(o),
      `Total: ${formatUsd(o.totalCents)}`,
      `Customer: ${o.customerName}, ${o.customerEmail}${o.customerPhone ? `, ${o.customerPhone}` : ""}${o.country ? `, ${o.country}` : ""}`,
      // The note itself stays in the admin: customers sometimes write private details there.
      ...(o.note ? ["There is a note on this order."] : []),
    ],
    button: adminOrder(o.id),
    replyTo: o.channel === "api" ? undefined : o.customerEmail,
  };
}

export async function alertOrder(kind: TeamOrderAlert, orderId: string, once?: string): Promise<void> {
  const order = await readOrder(orderId).catch(() => undefined);
  if (order) await emailTeam(teamOrderMail(kind, order), once);
}
