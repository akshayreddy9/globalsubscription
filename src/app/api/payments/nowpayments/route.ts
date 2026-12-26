import { revalidateTag } from "next/cache";
import { after } from "next/server";
import { readCryptoPayment, recordCryptoStatus, settleCryptoPayment, type CryptoPayment } from "@/lib/db/crypto";
import { readOrder } from "@/lib/db/ops";
import { alertOrder, emailBalance, emailCustomer, emailTeam } from "@/lib/order-emails";
import { cryptoConfig, isRedeposit, outcomeFor, verifyIpn } from "@/lib/payments/crypto";
import { fetchPayment } from "@/lib/payments/nowpayments";
import { absoluteUrl } from "@/lib/seo";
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

/** Tells the team about money that needs a person: for an order, or for a balance top-up. */
function alertProblem(p: CryptoPayment, kind: "partial" | "extra", once: string): Promise<void> {
  if (p.orderId) return alertOrder(kind, p.orderId, once);
  return emailTeam({ subject: "Check a balance top-up", text: ["Crypto money arrived for a balance top-up, but it couldn't be added by itself."], button: { label: "Open Resellers", url: absoluteUrl("/admin/resellers") } }, once);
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
    if (outcome === "redeposit") after(() => alertProblem(ours, "extra", `extra:${ref}:${payment.payment_id ?? ""}`));
    return reply({ ok: true });
  }
  await recordCryptoStatus(ref, {
    status: outcome === "mismatch" ? "mismatch" : String(payment.payment_status ?? "waiting").toLowerCase().slice(0, 30),
    paymentId: payment.payment_id != null ? String(payment.payment_id).slice(0, 40) : null,
    payCurrency: payment.pay_currency ? String(payment.pay_currency).slice(0, 20) : null,
    paidAmount: payment.actually_paid != null ? String(payment.actually_paid).slice(0, 40) : null,
  });

  // Notifications repeat; each problem is reported once a day at most, and not after it was settled.
  if ((outcome === "partial" || outcome === "mismatch") && !ours.settled) {
    after(async () => {
      if (outcome === "partial" && ours.orderId && ours.status !== "partially_paid") {
        const order = await readOrder(ours.orderId);
        if (order && (order.status === "new" || order.status === "awaiting_payment")) await emailCustomer("partial", order);
      }
      if (outcome === "partial" && ours.kind === "topup" && ours.resellerId != null && ours.status !== "partially_paid") await emailBalance("partial", ours.resellerId, ours.amountCents);
      await alertProblem(ours, "partial", `partial:${ref}`);
    });
  }
  if (outcome === "mismatch") console.error(`[crypto] Payment for ${ref} doesn't match the amount asked for; not applied.`);
  if (outcome === "paid") {
    const settled = await settleCryptoPayment(ref);
    if (settled.applied && settled.kind === "order") revalidateTag(TAGS.orders, { expire: 0 });
    if (settled.applied && settled.kind === "topup" && ours.resellerId != null) {
      const { resellerId, amountCents } = ours;
      after(() => emailBalance("added", resellerId, amountCents, settled.balanceCents));
    }
    if (settled.applied && settled.kind === "order" && ours.orderId) {
      const { orderId } = ours;
      after(async () => {
        if (!settled.orderOpen) return alertOrder("closed", orderId);
        const order = await readOrder(orderId);
        if (order) await emailCustomer("paid", order);
        await alertOrder("deliver", orderId);
      });
    }
  }
  return reply({ ok: true });
}
