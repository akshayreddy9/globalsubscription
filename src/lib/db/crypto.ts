import { connection } from "next/server";
import { all, one, run } from "./client";
import { CRYPTO_REVIEW } from "@/lib/payments/crypto";
import { inTransaction, ledger } from "./resellers";

/*
 * Crypto payments (NOWPayments). One row per payment we ask for: a website order, or a top-up
 * of an account balance. A payment is applied exactly once — `settled` flips from 0 to 1 in the
 * same transaction that marks the order paid or credits the balance.
 */

const now = () => new Date().toISOString();

export type CryptoKind = "order" | "topup";

export interface CryptoPayment {
  ref: string;
  kind: CryptoKind;
  orderId: string | null;
  resellerId: number | null;
  amountCents: number;
  invoiceUrl: string | null;
  paymentId: string | null;
  status: string;
  payCurrency: string | null;
  paidAmount: string | null;
  settled: boolean;
  createdAt: string;
  updatedAt: string;
}

function toPayment(r: Record<string, unknown>): CryptoPayment {
  return {
    ref: String(r.ref),
    kind: String(r.kind) as CryptoKind,
    orderId: (r.order_id as string | null) ?? null,
    resellerId: r.reseller_id == null ? null : Number(r.reseller_id),
    amountCents: Number(r.amount_cents),
    invoiceUrl: (r.invoice_url as string | null) ?? null,
    paymentId: (r.payment_id as string | null) ?? null,
    status: String(r.status),
    payCurrency: (r.pay_currency as string | null) ?? null,
    paidAmount: (r.paid_amount as string | null) ?? null,
    settled: Number(r.settled) === 1,
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at),
  };
}

export async function createCryptoPayment(p: { ref: string; kind: CryptoKind; orderId: string | null; resellerId: number | null; amountCents: number }): Promise<void> {
  const t = now();
  await run(
    `INSERT INTO crypto_payments (ref, kind, order_id, reseller_id, amount_cents, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(ref) DO UPDATE SET amount_cents = excluded.amount_cents, updated_at = excluded.updated_at WHERE crypto_payments.settled = 0`,
    [p.ref, p.kind, p.orderId, p.resellerId, p.amountCents, t, t],
  );
}

export async function saveInvoice(ref: string, invoiceId: string, url: string): Promise<void> {
  await run("UPDATE crypto_payments SET invoice_id = ?, invoice_url = ?, updated_at = ? WHERE ref = ?", [invoiceId, url, now(), ref]);
}

export async function readCryptoPayment(ref: string): Promise<CryptoPayment | undefined> {
  const r = await one("SELECT * FROM crypto_payments WHERE ref = ?", [ref]);
  return r ? toPayment(r) : undefined;
}

/** The crypto payment for a website order, if the customer chose crypto. */
export async function cryptoPaymentForOrder(orderId: string): Promise<CryptoPayment | undefined> {
  const r = await one("SELECT * FROM crypto_payments WHERE kind = 'order' AND order_id = ?", [orderId]);
  return r ? toPayment(r) : undefined;
}

/*
 * A top-up is stuck when money arrived that wasn't applied by itself: too little, a second
 * transfer, a wrong amount, or a confirmation that hasn't finished within a day.
 */
const CONFIRMING = ["confirming", "confirmed", "sending", "finished"];
const marks = (list: string[]) => list.map(() => "?").join(", ");
const STUCK = `p.kind = 'topup' AND p.settled = 0 AND (p.status IN (${marks(CRYPTO_REVIEW)}) OR (p.status IN (${marks(CONFIRMING)}) AND p.updated_at < ?))`;
const stuckArgs = () => [...CRYPTO_REVIEW, ...CONFIRMING, new Date(Date.now() - 86400_000).toISOString()];

export type TopUp = CryptoPayment & { account: string; stuck: boolean };

/** Balance payments in crypto across all accounts, newest first. */
export async function readTopUps(opts: { stuck?: boolean; resellerId?: number; limit: number; offset?: number }): Promise<TopUp[]> {
  await connection(); // "stuck" depends on the current time
  const where = [opts.stuck ? STUCK : "p.kind = 'topup'"];
  const args: (string | number)[] = [...stuckArgs(), ...(opts.stuck ? stuckArgs() : [])];
  if (opts.resellerId !== undefined) {
    where.push("p.reseller_id = ?");
    args.push(opts.resellerId);
  }
  const rows = await all(`SELECT p.*, r.name AS account, (${STUCK}) AS stuck FROM crypto_payments p LEFT JOIN resellers r ON r.id = p.reseller_id WHERE ${where.join(" AND ")} ORDER BY p.created_at DESC, p.ref LIMIT ? OFFSET ?`, [...args, opts.limit, opts.offset ?? 0]);
  return rows.map((r) => ({ ...toPayment(r), account: String(r.account ?? "Deleted account"), stuck: Number(r.stuck) === 1 }));
}

export async function countTopUps(stuck: boolean): Promise<number> {
  await connection();
  const r = await one<{ n: number }>(`SELECT COUNT(*) AS n FROM crypto_payments p WHERE ${stuck ? STUCK : "p.kind = 'topup'"}`, stuck ? stuckArgs() : []);
  return Number(r?.n ?? 0);
}

/**
 * Closes a stuck top-up by hand: adds `cents` to the balance (0 adds nothing) and settles it, all at
 * once, so a late confirmation can't add the money a second time.
 */
export async function closeStuckTopUp(ref: string, cents: number): Promise<{ ok: true; resellerId: number; balanceCents: number | null } | { ok: false }> {
  return inTransaction(async (tx) => {
    const row = (await tx.execute({ sql: `SELECT p.* FROM crypto_payments p WHERE p.ref = ? AND ${STUCK}`, args: [ref, ...stuckArgs()] })).rows[0];
    if (!row || row.reseller_id == null) return { ok: false as const };
    await tx.execute({ sql: "UPDATE crypto_payments SET settled = 1, status = 'handled', updated_at = ? WHERE ref = ?", args: [now(), ref] });
    const id = Number(row.reseller_id);
    if (!cents) return { ok: true as const, resellerId: id, balanceCents: null };
    const added = await tx.execute({ sql: "UPDATE resellers SET balance_cents = balance_cents + ? WHERE id = ?", args: [cents, id] });
    if (!added.rowsAffected) throw new Error("The balance account no longer exists.");
    return { ok: true as const, resellerId: id, balanceCents: await ledger(tx, id, cents, "topup", null, `Crypto top-up ${ref}, checked by the team`) };
  });
}

/** Crypto status per order, for flagging part-paid ones in the admin's order list. */
export async function cryptoStatuses(orderIds: string[]): Promise<Record<string, string>> {
  if (!orderIds.length) return {};
  const rows = await all<{ order_id: string; status: string }>(`SELECT order_id, status FROM crypto_payments WHERE kind = 'order' AND order_id IN (${orderIds.map(() => "?").join(", ")})`, orderIds);
  return Object.fromEntries(rows.map((r) => [r.order_id, r.status]));
}

/**
 * Stores the latest status from the provider. A settled payment keeps its final status, and once
 * money has arrived, an unpaid attempt (e.g. a second coin opened on the same page that expires)
 * can't hide it.
 */
export async function recordCryptoStatus(ref: string, s: { status: string; paymentId: string | null; payCurrency: string | null; paidAmount: string | null }): Promise<void> {
  await run(
    `UPDATE crypto_payments SET status = ?, payment_id = COALESCE(?, payment_id), pay_currency = COALESCE(?, pay_currency),
       paid_amount = COALESCE(?, paid_amount), updated_at = ? WHERE ref = ? AND settled = 0
       AND NOT (status IN ('partially_paid', 'mismatch', 'redeposit') AND ? IN ('created', 'waiting', 'expired', 'failed'))`,
    [s.status, s.paymentId, s.payCurrency, s.paidAmount, now(), ref, s.status],
  );
}

export type SettleResult = { applied: false } | { applied: true; kind: "order"; orderOpen: boolean } | { applied: true; kind: "topup"; balanceCents: number };

/**
 * Applies a confirmed payment once: marks the order paid, or credits the balance. An order
 * that was cancelled in the meantime is left alone and flagged for the admin to refund.
 */
export async function settleCryptoPayment(ref: string): Promise<SettleResult> {
  return inTransaction(async (tx) => {
    const row = (await tx.execute({ sql: "SELECT * FROM crypto_payments WHERE ref = ? AND settled = 0", args: [ref] })).rows[0];
    if (!row) return { applied: false } as const;
    const flagged = await tx.execute({ sql: "UPDATE crypto_payments SET settled = 1, status = 'finished', updated_at = ? WHERE ref = ? AND settled = 0", args: [now(), ref] });
    if (!flagged.rowsAffected) return { applied: false } as const;
    const p = toPayment(row as unknown as Record<string, unknown>);

    if (p.kind === "topup" && p.resellerId != null) {
      await tx.execute({ sql: "UPDATE resellers SET balance_cents = balance_cents + ? WHERE id = ?", args: [p.amountCents, p.resellerId] });
      const balanceCents = await ledger(tx, p.resellerId, p.amountCents, "topup", null, `Crypto top-up${p.payCurrency ? ` (${p.payCurrency.toUpperCase()})` : ""}`);
      return { applied: true, kind: "topup", balanceCents } as const;
    }

    const t = now();
    const paid = await tx.execute({ sql: "UPDATE orders SET status = 'paid', updated_at = ? WHERE id = ? AND status IN ('new', 'awaiting_payment')", args: [t, p.orderId] });
    if (!paid.rowsAffected) {
      await tx.execute({
        sql: "UPDATE orders SET admin_note = TRIM(COALESCE(admin_note, '') || char(10) || ?), updated_at = ? WHERE id = ?",
        args: ["Crypto payment arrived after this order was closed. Refund it in NOWPayments or reopen the order.", t, p.orderId],
      });
    }
    return { applied: true, kind: "order", orderOpen: paid.rowsAffected > 0 } as const;
  });
}
