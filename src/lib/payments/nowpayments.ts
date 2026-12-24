import { cryptoConfig, type IpnPayload } from "./crypto";

/*
 * Minimal NOWPayments API client. Only the hosted invoice page is used: the customer picks a
 * coin and pays there, so no wallet addresses or keys ever touch this site.
 */

const TIMEOUT_MS = 15_000;

export type InvoiceRequest = {
  ref: string;
  description: string;
  amountCents: number;
  ipnUrl: string;
  successUrl: string;
  cancelUrl: string;
  /** Where the customer goes when they sent less than the price. */
  partialUrl: string;
};

export async function createInvoice(r: InvoiceRequest): Promise<{ ok: true; id: string; url: string } | { ok: false; error: string }> {
  const config = cryptoConfig();
  if (!config) return { ok: false, error: "Crypto payments aren't switched on." };
  try {
    const res = await fetch(`${config.baseUrl}/invoice`, {
      method: "POST",
      headers: { "x-api-key": config.apiKey, "content-type": "application/json" },
      body: JSON.stringify({
        price_amount: Number((r.amountCents / 100).toFixed(2)),
        price_currency: "usd",
        order_id: r.ref,
        order_description: r.description.slice(0, 200),
        ipn_callback_url: r.ipnUrl,
        success_url: r.successUrl,
        cancel_url: r.cancelUrl,
        partially_paid_url: r.partialUrl,
      }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
      cache: "no-store",
    });
    const data = (await res.json().catch(() => ({}))) as { id?: string | number; invoice_url?: string; message?: string };
    if (!res.ok || !data.id || !data.invoice_url || !data.invoice_url.startsWith("https://")) {
      console.error("[crypto] Invoice failed:", res.status, data.message ?? "");
      return { ok: false, error: "We couldn't open the crypto payment page. Please try again in a minute, or message us." };
    }
    return { ok: true, id: String(data.id), url: data.invoice_url };
  } catch (err) {
    console.error("[crypto] Invoice request error:", err instanceof Error ? err.message : err);
    return { ok: false, error: "We couldn't reach the crypto payment service. Please try again in a minute." };
  }
}

/**
 * Asks NOWPayments directly for a payment's current state, as a second check on a webhook.
 * Returns undefined when it can't be read (the signed webhook is then used on its own).
 */
export async function fetchPayment(paymentId: string): Promise<IpnPayload | undefined> {
  const config = cryptoConfig();
  if (!config || !/^\d{1,30}$/.test(paymentId)) return undefined;
  try {
    const res = await fetch(`${config.baseUrl}/payment/${paymentId}`, {
      headers: { "x-api-key": config.apiKey },
      signal: AbortSignal.timeout(TIMEOUT_MS),
      cache: "no-store",
    });
    if (!res.ok) return undefined;
    const data = (await res.json()) as IpnPayload;
    return data && typeof data === "object" && data.payment_status ? data : undefined;
  } catch {
    return undefined;
  }
}
