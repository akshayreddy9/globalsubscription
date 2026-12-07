import nodemailer from "nodemailer";

/*
 * Sends sign-in codes over SMTP. Works with Gmail (an app password), Resend, Brevo, Zoho and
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

export async function sendLoginCode(to: string, code: string, storeName: string): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!emailConfigured()) {
    if (process.env.NODE_ENV !== "production") {
      console.info(`[account] Sign-in code for ${to}: ${code} (SMTP isn't set up, so it is only printed here)`);
      return { ok: true };
    }
    return { ok: false, error: "Account sign-in isn't switched on yet. You can still order without an account." };
  }
  const port = Number(process.env.SMTP_PORT || 465);
  const transport = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port,
    secure: port === 465,
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
  });
  const from = process.env.EMAIL_FROM || `${storeName} <${process.env.SMTP_USER}>`;
  try {
    await transport.sendMail({
      from,
      to,
      subject: `${code} is your ${storeName} sign-in code`,
      text: `Your ${storeName} sign-in code is ${code}\n\nIt works once, for 10 minutes. If you didn't ask for it, you can ignore this email.\n\nWe will never ask for your password.`,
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
