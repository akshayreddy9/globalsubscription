import nodemailer from "nodemailer";

/*
 * Sends the store's emails over SMTP. Works with Gmail (an app password), Resend, Brevo, Zoho and
 * most email services. Without SMTP settings, development prints the code to the server log
 * and production says sign-in isn't available yet — ordering is never affected.
 */

export function emailConfigured(): boolean {
  return Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS);
}

/** Whether customers can sign in on this deployment. */
export function signInAvailable(): boolean {
  return emailConfigured() || process.env.NODE_ENV !== "production";
}

function transport() {
  const port = Number(process.env.SMTP_PORT || 465);
  return nodemailer.createTransport({ host: process.env.SMTP_HOST, port, secure: port === 465, connectionTimeout: 10_000, greetingTimeout: 10_000, socketTimeout: 15_000, auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } });
}

const fromAddress = (storeName: string) => process.env.EMAIL_FROM || `${storeName} <${process.env.SMTP_USER}>`;

export type StoreMail = {
  storeName: string;
  to: string;
  subject: string;
  text: string[];
  items?: string[];
  button?: { label: string; url: string };
  link?: { label: string; url: string };
  replyTo?: string;
};

/** The plain-text and HTML versions of an email. Everything that came from a person is escaped. */
export function renderMail(m: Pick<StoreMail, "text" | "items" | "button" | "link">): { text: string; html: string } {
  const links = [m.button, m.link].filter((l) => l !== undefined);
  const items = m.items ?? [];
  return {
    text: [...m.text, ...(items.length ? [items.map((i) => `- ${i}`).join("\n")] : []), ...links.map((l) => `${l.label}: ${l.url}`)].join("\n\n"),
    html: `<div style="font-family:system-ui,sans-serif;font-size:15px;color:#111;line-height:1.5">${m.text.map((t) => `<p>${escapeHtml(t)}</p>`).join("")}${items.length ? `<ul>${items.map((i) => `<li>${escapeHtml(i)}</li>`).join("")}</ul>` : ""}${m.button ? `<p><a href="${escapeHtml(m.button.url)}" style="display:inline-block;background:#0b3d2e;color:#fff;padding:10px 18px;border-radius:999px;text-decoration:none;font-weight:600">${escapeHtml(m.button.label)}</a></p>` : ""}${m.link ? `<p><a href="${escapeHtml(m.link.url)}">${escapeHtml(m.link.label)}</a></p>` : ""}</div>`,
  };
}

/** Sends one email. "skipped" until SMTP is set up; never throws. */
export async function sendStoreMail(m: StoreMail): Promise<"sent" | "failed" | "skipped"> {
  if (!emailConfigured()) return "skipped";
  try {
    await transport().sendMail({ from: fromAddress(m.storeName), to: m.to, replyTo: m.replyTo, subject: `${m.subject} — ${m.storeName}`, ...renderMail(m) });
    return "sent";
  } catch (err) {
    console.error("[email] Could not send:", err instanceof Error ? err.message : err);
    return "failed";
  }
}

const usd = (cents: number) => `$${(cents / 100).toFixed(2)}`;

export type OrderEmail = {
  storeName: string;
  orderId: string;
  to: string;
  lines: { title: string; planLabel: string; qty: number; totalCents: number }[];
  totalCents: number;
  /** How the customer is paying: already paid from balance, crypto payment page, or a payment link from the team. */
  payment: "balance" | "crypto" | "request";
  trackUrl: string;
};

/** Order confirmation for the customer. Skipped (returns false) until SMTP is set up. */
export async function sendOrderConfirmation(o: OrderEmail): Promise<boolean> {
  if (!emailConfigured()) return false;
  const items = o.lines.map((l) => `${l.title} — ${l.planLabel}${l.qty > 1 ? ` × ${l.qty}` : ""}: ${usd(l.totalCents)}`);
  const next = {
    balance: "It was paid from your account balance. We're activating it now.",
    crypto: "Complete the crypto payment on the payment page. Once it's confirmed, the order is marked paid automatically and we start delivery. If you closed the page, open the tracking link below to pay.",
    request: "Our team will confirm availability and send you a secure payment link. Delivery starts as soon as payment is confirmed.",
  }[o.payment];
  try {
    await transport().sendMail({
      from: fromAddress(o.storeName),
      to: o.to,
      subject: `Order ${o.orderId} received — ${o.storeName}`,
      text: [`Thanks for your order!`, ``, `Order number: ${o.orderId}`, ``, ...items, `Total: ${usd(o.totalCents)}`, ``, next, ``, `Track it any time: ${o.trackUrl}`, ``, `We will never ask for your password by email or chat.`].join("\n"),
      html: `<div style="font-family:system-ui,sans-serif;font-size:15px;color:#111;line-height:1.5"><p>Thanks for your order!</p><p>Order number: <strong style="font-family:monospace;font-size:18px">${escapeHtml(o.orderId)}</strong></p><ul>${items.map((i) => `<li>${escapeHtml(i)}</li>`).join("")}</ul><p><strong>Total: ${usd(o.totalCents)}</strong></p><p>${escapeHtml(next)}</p><p><a href="${escapeHtml(o.trackUrl)}">Track your order</a></p><p style="color:#555">We will never ask for your password by email or chat.</p></div>`,
    });
    return true;
  } catch (err) {
    console.error("[orders] Could not send confirmation email:", err instanceof Error ? err.message : err);
    return false;
  }
}

export async function sendLoginCode(to: string, code: string, storeName: string): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!emailConfigured()) {
    if (process.env.NODE_ENV !== "production") {
      console.info(`[account] Sign-in code for ${to}: ${code} (SMTP isn't set up, so it is only printed here)`);
      return { ok: true };
    }
    return { ok: false, error: "Account sign-in isn't switched on yet. You can still order without an account." };
  }
  try {
    await transport().sendMail({
      from: fromAddress(storeName),
      to,
      subject: `${code} is your ${storeName} sign-in code`,
      text: `Your ${storeName} sign-in code is ${code}\n\nIt works once, for 10 minutes. If you didn't ask for it, you can ignore this email.\n\nWe will never ask for your password by email or chat.`,
      html: `<div style="font-family:system-ui,sans-serif;font-size:16px;color:#111"><p>Your ${escapeHtml(storeName)} sign-in code is</p><p style="font-size:32px;font-weight:700;letter-spacing:6px;margin:8px 0">${code}</p><p style="color:#555">It works once, for 10 minutes. If you didn't ask for it, you can ignore this email.</p></div>`,
    });
    return { ok: true };
  } catch (err) {
    console.error("[account] Could not send sign-in email:", err instanceof Error ? err.message : err);
    return { ok: false, error: "We couldn't send the email just now. Please try again in a minute." };
  }
}

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}
