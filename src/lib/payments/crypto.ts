import { createHmac, timingSafeEqual } from "node:crypto";

/*
 * Automatic crypto payments through NOWPayments: configuration, webhook signature checks and
 * the rules for when a payment counts as paid. Pure functions, so they are unit-tested.
 *
 * Env (all server-side, never sent to the browser):
 *  - NOWPAYMENTS_API_KEY     API key from the NOWPayments dashboard
 *  - NOWPAYMENTS_IPN_SECRET  IPN secret from the dashboard (signs the payment notifications)
 *  - NOWPAYMENTS_SANDBOX=1   optional: use the sandbox while testing
 * Crypto checkout only appears once both the key and the secret are set.
 */

export type CryptoConfig = { apiKey: string; ipnSecret: string; baseUrl: string; sandbox: boolean };

export function cryptoConfig(env: Record<string, string | undefined> = process.env): CryptoConfig | null {
  const apiKey = env.NOWPAYMENTS_API_KEY?.trim();
  const ipnSecret = env.NOWPAYMENTS_IPN_SECRET?.trim();
  if (!apiKey || !ipnSecret) return null;
  const sandbox = env.NOWPAYMENTS_SANDBOX === "1";
  return { apiKey, ipnSecret, sandbox, baseUrl: sandbox ? "https://api-sandbox.nowpayments.io/v1" : "https://api.nowpayments.io/v1" };
}

export const cryptoEnabled = () => cryptoConfig() !== null;

/** Balance top-ups paid in crypto: limits in US cents. */
export const TOPUP_MIN_CENTS = 500;
export const TOPUP_MAX_CENTS = 100_000;

/* ---------- Webhook (IPN) signatures ---------- */

/** Object keys sorted at every level; arrays keep their order. NOWPayments signs this form. */
export function sortDeep(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sortDeep);
  if (value && typeof value === "object" && value.constructor === Object) {
    return Object.fromEntries(
      Object.keys(value)
        .sort()
        .map((k) => [k, sortDeep((value as Record<string, unknown>)[k])]),
    );
  }
  return value;
}

/** HMAC-SHA512 (hex) of the key-sorted JSON body, keyed with the IPN secret. */
export function signIpn(payload: unknown, secret: string): string {
  return createHmac("sha512", secret.trim()).update(JSON.stringify(sortDeep(payload))).digest("hex");
}

export type IpnPayload = {
  payment_id?: number | string;
  /** Set on a "re-deposit": a second transfer to an address that was already paid. */
  parent_payment_id?: number | string | null;
  invoice_id?: number | string | null;
  payment_status?: string;
  order_id?: string | null;
  price_amount?: number | string;
  price_currency?: string;
  pay_amount?: number | string;
  actually_paid?: number | string;
  pay_currency?: string;
};

/** Checks the `x-nowpayments-sig` header against the raw request body. */
export function verifyIpn(rawBody: string, signature: string | null, secret: string): { ok: true; payload: IpnPayload } | { ok: false } {
  if (!signature || !/^[0-9a-f]{128}$/i.test(signature.trim())) return { ok: false };
  let payload: unknown;
  try {
    payload = JSON.parse(rawBody);
  } catch {
    return { ok: false };
  }
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) return { ok: false };
  const expected = Buffer.from(signIpn(payload, secret), "hex");
  const given = Buffer.from(signature.trim().toLowerCase(), "hex");
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return { ok: false };
  return { ok: true, payload: payload as IpnPayload };
}

/* ---------- When does a payment count? ---------- */

export type CryptoOutcome = "paid" | "partial" | "pending" | "failed" | "mismatch" | "redeposit";

/** Whether this is a second transfer to an address that was already used. */
export function isRedeposit(p: IpnPayload): boolean {
  const parent = String(p.parent_payment_id ?? "");
  return parent !== "" && parent !== "0" && parent !== String(p.payment_id ?? "");
}

/** Statuses the team has to look at: money arrived, but not (provably) the full amount. */
export const CRYPTO_REVIEW = ["partially_paid", "mismatch", "redeposit"];

/** Whether an order is still open while crypto money that needs checking has arrived for it. */
export function needsPaymentCheck(orderStatus: string, cryptoStatus: string | undefined): boolean {
  return (orderStatus === "new" || orderStatus === "awaiting_payment") && CRYPTO_REVIEW.includes(cryptoStatus ?? "");
}

/**
 * Only `finished` (the provider has sent the money on) counts as paid, and only when the
 * notification is for this payment and its price matches what we asked for, in USD.
 * A re-deposit never counts by itself: it repeats the full price and can be "finished" whatever
 * amount was sent, so NOWPayments advises against delivering on it. The team checks the total.
 */
export function outcomeFor(p: IpnPayload, expected: { ref: string; amountCents: number }): CryptoOutcome {
  const status = String(p.payment_status ?? "").toLowerCase();
  if (isRedeposit(p)) return status === "finished" || status === "partially_paid" ? "redeposit" : "pending";
  if (status === "failed" || status === "expired" || status === "refunded") return "failed";
  if (status === "partially_paid") return "partial";
  if (status !== "finished") return "pending";
  const cents = Math.round(Number(p.price_amount) * 100);
  const sameOrder = String(p.order_id ?? "") === expected.ref;
  const sameCurrency = String(p.price_currency ?? "").toLowerCase() === "usd";
  if (!sameOrder || !sameCurrency || !Number.isFinite(cents) || Math.abs(cents - expected.amountCents) > 1) return "mismatch";
  return "paid";
}
