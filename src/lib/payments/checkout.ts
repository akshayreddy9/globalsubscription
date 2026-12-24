import { createCryptoPayment, saveInvoice, type CryptoKind } from "@/lib/db/crypto";
import { absoluteUrl } from "@/lib/seo";
import { createInvoice } from "./nowpayments";

/**
 * Records a crypto payment and opens a NOWPayments invoice for it. Returns the hosted payment
 * page to send the customer to. Safe to call again for the same ref (a fresh invoice replaces
 * the old one until the payment is settled).
 */
export async function openCryptoInvoice(p: {
  ref: string;
  kind: CryptoKind;
  orderId: string | null;
  resellerId: number | null;
  amountCents: number;
  description: string;
  successPath: string;
  cancelPath: string;
  partialPath: string;
}): Promise<{ ok: true; url: string } | { ok: false; error: string }> {
  await createCryptoPayment({ ref: p.ref, kind: p.kind, orderId: p.orderId, resellerId: p.resellerId, amountCents: p.amountCents });
  const invoice = await createInvoice({
    ref: p.ref,
    description: p.description,
    amountCents: p.amountCents,
    ipnUrl: absoluteUrl("/api/payments/nowpayments"),
    successUrl: absoluteUrl(p.successPath),
    cancelUrl: absoluteUrl(p.cancelPath),
    partialUrl: absoluteUrl(p.partialPath),
  });
  if (!invoice.ok) return invoice;
  await saveInvoice(p.ref, invoice.id, invoice.url);
  return { ok: true, url: invoice.url };
}
