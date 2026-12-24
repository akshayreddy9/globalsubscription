import { revalidateTag } from "next/cache";
import { readCryptoPayment, recordCryptoStatus, settleCryptoPayment } from "@/lib/db/crypto";
import { cryptoConfig, isRedeposit, outcomeFor, verifyIpn } from "@/lib/payments/crypto";
import { fetchPayment } from "@/lib/payments/nowpayments";
import { TAGS } from "@/lib/tags";

/*
 * NOWPayments payment notifications (IPN). NOWPayments POSTs here whenever a payment's status
 * changes. Nothing is trusted unless the HMAC signature checks out with our IPN secret; the
 * payment is then re-read from the NOWPayments API when possible, and applied only once.
 */

const MAX_BODY = 20_000;

function reply(body: Record<string, unknown>, status = 200): Response {
  return Response.json(body, { status, headers: { "cache-control": "no-store" } });
}

export async function POST(request: Request): Promise<Response> {
  const config = cryptoConfig();
  if (!config) return reply({ error: "not enabled" }, 404);

  const raw = await request.text();
  if (raw.length > MAX_BODY) return reply({ error: "too large" }, 413);
  const verified = verifyIpn(raw, request.headers.get("x-nowpayments-sig"), config.ipnSecret);
  if (!verified.ok) return reply({ error: "bad signature" }, 401);

  let payment = verified.payload;
  const ref = String(payment.order_id ?? "");
  const ours = ref ? await readCryptoPayment(ref) : undefined;
  // Not one of ours (or already handled elsewhere): acknowledge so it isn't retried forever.
  if (!ours) return reply({ ok: true, ignored: true });

  // Second opinion straight from the API, when it can be read.
  if (payment.payment_id != null) {
    const fresh = await fetchPayment(String(payment.payment_id));
    if (fresh && (fresh.order_id == null || String(fresh.order_id) === ref)) payment = { ...payment, ...fresh, order_id: ref, parent_payment_id: payment.parent_payment_id ?? fresh.parent_payment_id };
  }

  const outcome = outcomeFor(payment, { ref, amountCents: ours.amountCents });
  if (isRedeposit(payment)) {
    // Keep the first payment's id and amount on record; just flag that more money arrived.
    if (outcome === "redeposit") await recordCryptoStatus(ref, { status: "redeposit", paymentId: null, payCurrency: null, paidAmount: null });
    return reply({ ok: true });
  }
  await recordCryptoStatus(ref, {
    status: outcome === "mismatch" ? "mismatch" : String(payment.payment_status ?? "waiting").toLowerCase().slice(0, 30),
    paymentId: payment.payment_id != null ? String(payment.payment_id).slice(0, 40) : null,
    payCurrency: payment.pay_currency ? String(payment.pay_currency).slice(0, 20) : null,
    paidAmount: payment.actually_paid != null ? String(payment.actually_paid).slice(0, 40) : null,
  });

  if (outcome === "mismatch") console.error(`[crypto] Payment for ${ref} doesn't match the amount asked for; not applied.`);
  if (outcome === "paid") {
    const settled = await settleCryptoPayment(ref);
    if (settled.applied && settled.kind === "order") revalidateTag(TAGS.orders, { expire: 0 });
  }
  return reply({ ok: true });
}
