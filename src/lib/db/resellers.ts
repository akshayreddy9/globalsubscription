import type { InValue, Transaction } from "@libsql/client";
import type { PricedLine } from "@/lib/orders/pricing";
import { hashKey, keyPreview, makeApiKey } from "@/lib/reseller/logic";
import { all, db, one, run } from "./client";

/*
 * Reseller accounts for the API: prepaid USD balance, per-reseller discount, a ledger of every
 * balance change, stable numeric service IDs and numeric API order IDs. Every balance change
 * runs in a write transaction with a conditional update, so a balance can never go negative
 * and an order can never be refunded twice.
 */

const now = () => new Date().toISOString();

export interface Reseller {
  id: number;
  createdAt: string;
  name: string;
  contact: string;
  note: string | null;
  discountPct: number;
  balanceCents: number;
  active: boolean;
  keyPrefix: string;
  lastUsedAt: string | null;
  orders: number;
}

function toReseller(r: Record<string, unknown>): Reseller {
  return {
    id: Number(r.id),
    createdAt: String(r.created_at),
    name: String(r.name),
    contact: String(r.contact),
    note: (r.note as string | null) ?? null,
    discountPct: Number(r.discount_pct),
    balanceCents: Number(r.balance_cents),
    active: Number(r.active) === 1,
    keyPrefix: String(r.key_prefix),
    lastUsedAt: (r.last_used_at as string | null) ?? null,
    orders: Number(r.orders ?? 0),
  };
}

const SELECT_RESELLER = `SELECT r.*, (SELECT COUNT(*) FROM api_orders a WHERE a.reseller_id = r.id) AS orders FROM resellers r`;

export async function readResellers(): Promise<Reseller[]> {
  return (await all(`${SELECT_RESELLER} ORDER BY r.created_at DESC`)).map(toReseller);
}

export async function readReseller(id: number): Promise<Reseller | undefined> {
  const r = await one(`${SELECT_RESELLER} WHERE r.id = ?`, [id]);
  return r ? toReseller(r) : undefined;
}

export type ResellerInput = { name: string; contact: string; note: string | null; discountPct: number; active: boolean };

/** Creates a reseller and returns the API key. The key is shown once; only its hash is stored. */
export async function createReseller(input: Omit<ResellerInput, "active">): Promise<{ id: number; key: string }> {
  const key = makeApiKey();
  const res = await run("INSERT INTO resellers (created_at, name, contact, note, discount_pct, key_hash, key_prefix) VALUES (?, ?, ?, ?, ?, ?, ?)", [
    now(),
    input.name,
    input.contact,
    input.note,
    input.discountPct,
    await hashKey(key),
    keyPreview(key),
  ]);
  return { id: Number(res.lastId), key };
}

export async function updateReseller(id: number, input: ResellerInput): Promise<boolean> {
  const res = await run("UPDATE resellers SET name = ?, contact = ?, note = ?, discount_pct = ?, active = ? WHERE id = ?", [input.name, input.contact, input.note, input.discountPct, input.active ? 1 : 0, id]);
  return res.changes > 0;
}

/** Replaces the API key; the old one stops working immediately. */
export async function rotateKey(id: number): Promise<string | undefined> {
  const key = makeApiKey();
  const res = await run("UPDATE resellers SET key_hash = ?, key_prefix = ? WHERE id = ?", [await hashKey(key), keyPreview(key), id]);
  return res.changes ? key : undefined;
}

/** Looks a reseller up by API key (hash match) and records when the key was last used. */
export async function resellerForKey(key: string): Promise<Reseller | undefined> {
  const r = await one(`${SELECT_RESELLER} WHERE r.key_hash = ?`, [await hashKey(key)]);
  if (!r) return undefined;
  await run("UPDATE resellers SET last_used_at = ? WHERE id = ?", [now(), Number(r.id)]);
  return toReseller(r);
}

/* ---------- Balance ---------- */

export interface LedgerEntry {
  id: number;
  createdAt: string;
  amountCents: number;
  balanceAfterCents: number;
  kind: "topup" | "adjust" | "order" | "refund";
  orderId: string | null;
  note: string | null;
}

export async function readLedger(resellerId: number, limit = 50): Promise<LedgerEntry[]> {
  const rows = await all("SELECT * FROM reseller_ledger WHERE reseller_id = ? ORDER BY id DESC LIMIT ?", [resellerId, limit]);
  return rows.map((r) => ({
    id: Number(r.id),
    createdAt: String(r.created_at),
    amountCents: Number(r.amount_cents),
    balanceAfterCents: Number(r.balance_after_cents),
    kind: String(r.kind) as LedgerEntry["kind"],
    orderId: (r.order_id as string | null) ?? null,
    note: (r.note as string | null) ?? null,
  }));
}

export async function inTransaction<T>(fn: (tx: Transaction) => Promise<T>): Promise<T> {
  const tx = await (await db()).transaction("write");
  try {
    const result = await fn(tx);
    await tx.commit();
    return result;
  } catch (err) {
    await tx.rollback().catch(() => {});
    throw err;
  } finally {
    tx.close();
  }
}

export async function ledger(tx: Transaction, resellerId: number, amountCents: number, kind: LedgerEntry["kind"], orderId: string | null, note: string | null): Promise<number> {
  const row = (await tx.execute({ sql: "SELECT balance_cents FROM resellers WHERE id = ?", args: [resellerId] })).rows[0];
  const balance = Number(row?.balance_cents ?? 0);
  await tx.execute({
    sql: "INSERT INTO reseller_ledger (reseller_id, created_at, amount_cents, balance_after_cents, kind, order_id, note) VALUES (?, ?, ?, ?, ?, ?, ?)",
    args: [resellerId, now(), amountCents, balance, kind, orderId, note],
  });
  return balance;
}

/** Adds (or, with a negative amount, removes) balance. Refuses to go below zero. */
export async function adjustBalance(resellerId: number, amountCents: number, kind: "topup" | "adjust", note: string | null): Promise<{ ok: true; balanceCents: number } | { ok: false; error: string }> {
  if (!Number.isInteger(amountCents) || amountCents === 0) return { ok: false, error: "Enter an amount." };
  return inTransaction(async (tx) => {
    const res = await tx.execute({ sql: "UPDATE resellers SET balance_cents = balance_cents + ? WHERE id = ? AND balance_cents + ? >= 0", args: [amountCents, resellerId, amountCents] });
    if (!res.rowsAffected) return { ok: false as const, error: "That would make the balance negative." };
    return { ok: true as const, balanceCents: await ledger(tx, resellerId, amountCents, kind, null, note) };
  });
}

/* ---------- Service numbers ---------- */

const pairKey = (productId: string, planId: string) => `${productId}:${planId}`;

/** Stable numeric IDs for plans (reseller panels store services by number). Created on first use. */
export async function serviceNumbers(pairs: { productId: string; planId: string }[]): Promise<Map<string, number>> {
  const existing = await all("SELECT num, product_id, plan_id FROM service_numbers");
  const map = new Map(existing.map((r) => [pairKey(String(r.product_id), String(r.plan_id)), Number(r.num)]));
  const missing = pairs.filter((p) => !map.has(pairKey(p.productId, p.planId)));
  if (missing.length) {
    await (await db()).batch(
      missing.map((p) => ({
        sql: "INSERT OR IGNORE INTO service_numbers (num, product_id, plan_id) SELECT COALESCE(MAX(num), 100) + 1, ?, ? FROM service_numbers",
        args: [p.productId, p.planId] as InValue[],
      })),
      "write",
    );
    for (const r of await all("SELECT num, product_id, plan_id FROM service_numbers")) map.set(pairKey(String(r.product_id), String(r.plan_id)), Number(r.num));
  }
  return map;
}

export async function serviceByNumber(num: number): Promise<{ productId: string; planId: string } | undefined> {
  const r = await one("SELECT product_id, plan_id FROM service_numbers WHERE num = ?", [num]);
  return r ? { productId: String(r.product_id), planId: String(r.plan_id) } : undefined;
}

/* ---------- API orders ---------- */

export type NewApiOrder = {
  reseller: Reseller;
  orderId: string;
  serviceNum: number;
  link: string;
  quantity: number;
  country: string | null;
  lines: PricedLine[];
  subtotalCents: number;
  chargeCents: number;
};

/**
 * Takes the charge from the reseller's balance and saves the order (already paid) in one
 * transaction. Returns the numeric API order ID.
 */
export async function placeApiOrder(o: NewApiOrder): Promise<{ ok: true; num: number } | { ok: false; reason: "funds" | "duplicate_id" }> {
  try {
    return await inTransaction(async (tx) => {
      const paid = await tx.execute({ sql: "UPDATE resellers SET balance_cents = balance_cents - ? WHERE id = ? AND active = 1 AND balance_cents >= ?", args: [o.chargeCents, o.reseller.id, o.chargeCents] });
      if (!paid.rowsAffected) throw new FundsError();
      const num = Number((await tx.execute("SELECT COALESCE(MAX(num), 10000) + 1 AS n FROM api_orders")).rows[0]?.n);
      const t = now();
      await tx.execute({
        sql: `INSERT INTO orders (id, created_at, updated_at, status, channel, customer_name, customer_email, customer_phone, country, lines, subtotal_cents, discount_cents, total_cents, coupon, note)
              VALUES (?, ?, ?, 'paid', 'api', ?, ?, NULL, ?, ?, ?, ?, ?, NULL, ?)`,
        args: [o.orderId, t, t, o.reseller.name, o.reseller.contact.toLowerCase(), o.country, JSON.stringify(o.lines), o.subtotalCents, o.subtotalCents - o.chargeCents, o.chargeCents, `Reseller API order #${num} — activate for: ${o.link}`],
      });
      await tx.execute({
        sql: "INSERT INTO api_orders (num, order_id, reseller_id, service_num, link, quantity, charge_cents, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
        args: [num, o.orderId, o.reseller.id, o.serviceNum, o.link, o.quantity, o.chargeCents, t],
      });
      await ledger(tx, o.reseller.id, -o.chargeCents, "order", o.orderId, `API order #${num}`);
      return { ok: true as const, num };
    });
  } catch (err) {
    if (err instanceof FundsError) return { ok: false, reason: "funds" };
    if (String(err).includes("UNIQUE")) return { ok: false, reason: "duplicate_id" };
    throw err;
  }
}

class FundsError extends Error {}

export interface ApiOrderView {
  num: number;
  orderId: string;
  resellerId: number;
  resellerName: string;
  serviceNum: number;
  link: string;
  quantity: number;
  chargeCents: number;
  refunded: boolean;
  createdAt: string;
  status: string;
  delivery: string | null;
  title: string;
}

function toApiOrder(r: Record<string, unknown>): ApiOrderView {
  const lines = JSON.parse(String(r.lines ?? "[]")) as PricedLine[];
  return {
    num: Number(r.num),
    orderId: String(r.order_id),
    resellerId: Number(r.reseller_id),
    resellerName: String(r.reseller_name ?? ""),
    serviceNum: Number(r.service_num),
    link: String(r.link),
    quantity: Number(r.quantity),
    chargeCents: Number(r.charge_cents),
    refunded: Number(r.refunded) === 1,
    createdAt: String(r.created_at),
    status: String(r.status),
    delivery: (r.delivery as string | null) ?? null,
    title: lines.map((l) => `${l.title} · ${l.planLabel}`).join(", "),
  };
}

const SELECT_API_ORDER = `SELECT a.*, o.status, o.delivery, o.lines, r.name AS reseller_name
  FROM api_orders a JOIN orders o ON o.id = a.order_id JOIN resellers r ON r.id = a.reseller_id`;

/** A reseller's own orders by API number; other resellers' orders are never returned. */
export async function readApiOrders(resellerId: number, nums: number[]): Promise<ApiOrderView[]> {
  if (!nums.length) return [];
  const rows = await all(`${SELECT_API_ORDER} WHERE a.reseller_id = ? AND a.num IN (${nums.map(() => "?").join(",")})`, [resellerId, ...nums]);
  return rows.map(toApiOrder);
}

export async function recentApiOrders(resellerId: number, limit = 30): Promise<ApiOrderView[]> {
  return (await all(`${SELECT_API_ORDER} WHERE a.reseller_id = ? ORDER BY a.num DESC LIMIT ?`, [resellerId, limit])).map(toApiOrder);
}

export async function apiOrderFor(orderId: string): Promise<ApiOrderView | undefined> {
  const r = await one(`${SELECT_API_ORDER} WHERE a.order_id = ?`, [orderId]);
  return r ? toApiOrder(r) : undefined;
}

/** Credits the charge back to the reseller once, when an API order is cancelled or refunded. */
export async function refundApiOrder(orderId: string): Promise<number> {
  return inTransaction(async (tx) => {
    const row = (await tx.execute({ sql: "SELECT num, reseller_id, charge_cents FROM api_orders WHERE order_id = ? AND refunded = 0", args: [orderId] })).rows[0];
    if (!row) return 0;
    const flagged = await tx.execute({ sql: "UPDATE api_orders SET refunded = 1 WHERE order_id = ? AND refunded = 0", args: [orderId] });
    if (!flagged.rowsAffected) return 0;
    const cents = Number(row.charge_cents);
    await tx.execute({ sql: "UPDATE resellers SET balance_cents = balance_cents + ? WHERE id = ?", args: [cents, Number(row.reseller_id)] });
    await ledger(tx, Number(row.reseller_id), cents, "refund", orderId, `Refund for API order #${Number(row.num)}`);
    return cents;
  });
}

/* ---------- Account balances ---------- */
/*
 * A customer account can own one balance (the same record as a reseller API account), used
 * both for website orders ("Pay from balance") and for API orders. It is opened on demand,
 * so plain shoppers never get one. An account the admin created earlier for the same email
 * is linked instead of creating a second one.
 */

/** The balance account owned by a customer, if they have one. */
export async function walletForCustomer(customerId: number): Promise<Reseller | undefined> {
  const r = await one(`${SELECT_RESELLER} JOIN reseller_owners w ON w.reseller_id = r.id WHERE w.customer_id = ?`, [customerId]);
  return r ? toReseller(r) : undefined;
}

/** Email of the customer account that owns a balance, for the admin. */
export async function ownerEmail(resellerId: number): Promise<string | undefined> {
  const r = await one<{ email: string }>("SELECT c.email FROM reseller_owners w JOIN customers c ON c.id = w.customer_id WHERE w.reseller_id = ?", [resellerId]);
  return r?.email;
}

/** Returns the customer's balance account, linking or creating one the first time. */
export async function openWallet(customer: { id: number; email: string }): Promise<Reseller> {
  const existing = await walletForCustomer(customer.id);
  if (existing) return existing;
  // An account the admin already set up for this email (and not yet claimed) is linked.
  const match = await one<{ id: number }>(
    "SELECT r.id FROM resellers r WHERE lower(r.contact) = ? AND NOT EXISTS (SELECT 1 FROM reseller_owners w WHERE w.reseller_id = r.id) ORDER BY r.id LIMIT 1",
    [customer.email.toLowerCase()],
  );
  let resellerId: number;
  if (match) resellerId = Number(match.id);
  else {
    resellerId = (await createReseller({ name: customer.email, contact: customer.email, note: "Opened from the customer's account page", discountPct: 0 })).id;
    // The random key made here is never shown, so mark the account as having no key yet.
    await run("UPDATE resellers SET key_prefix = '' WHERE id = ?", [resellerId]);
  }
  await run("INSERT OR IGNORE INTO reseller_owners (customer_id, reseller_id) VALUES (?, ?)", [customer.id, resellerId]);
  const wallet = await walletForCustomer(customer.id);
  if (!wallet) throw new Error("Could not open the balance account.");
  return wallet;
}

export type BalanceOrder = {
  resellerId: number;
  id: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string | null;
  country: string | null;
  lines: PricedLine[];
  subtotalCents: number;
  discountCents: number;
  totalCents: number;
  coupon: string | null;
  note: string | null;
  account?: string | null;
};

class CouponUsedError extends Error {}

/**
 * Pays a website order from the account balance and saves it as paid, in one transaction:
 * the coupon use is reserved, the balance is charged only if it covers the total, and the
 * payment is recorded so a cancellation can refund it.
 */
export async function payOrderFromBalance(o: BalanceOrder): Promise<{ ok: true; balanceCents: number } | { ok: false; reason: "funds" | "duplicate_id" | "coupon_used_up" }> {
  try {
    return await inTransaction(async (tx) => {
      if (o.coupon) {
        const used = await tx.execute({ sql: "UPDATE coupons SET uses = uses + 1 WHERE code = ? AND active = 1 AND (max_uses IS NULL OR uses < max_uses)", args: [o.coupon] });
        if (!used.rowsAffected) throw new CouponUsedError();
      }
      const paid = await tx.execute({ sql: "UPDATE resellers SET balance_cents = balance_cents - ? WHERE id = ? AND active = 1 AND balance_cents >= ?", args: [o.totalCents, o.resellerId, o.totalCents] });
      if (!paid.rowsAffected) throw new FundsError();
      const t = now();
      await tx.execute({
        sql: `INSERT INTO orders (id, created_at, updated_at, status, channel, customer_name, customer_email, customer_phone, country, lines, subtotal_cents, discount_cents, total_cents, coupon, note, account)
              VALUES (?, ?, ?, 'paid', 'balance', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        args: [o.id, t, t, o.customerName, o.customerEmail.toLowerCase(), o.customerPhone, o.country, JSON.stringify(o.lines), o.subtotalCents, o.discountCents, o.totalCents, o.coupon, o.note, o.account ?? null],
      });
      await tx.execute({ sql: "INSERT INTO wallet_payments (order_id, reseller_id, amount_cents, created_at) VALUES (?, ?, ?, ?)", args: [o.id, o.resellerId, o.totalCents, t] });
      const balanceCents = await ledger(tx, o.resellerId, -o.totalCents, "order", o.id, "Website order paid from balance");
      return { ok: true as const, balanceCents };
    });
  } catch (err) {
    if (err instanceof FundsError) return { ok: false, reason: "funds" };
    if (err instanceof CouponUsedError) return { ok: false, reason: "coupon_used_up" };
    if (String(err).includes("UNIQUE")) return { ok: false, reason: "duplicate_id" };
    throw err;
  }
}

/** Credits a balance-paid website order back once, when it is cancelled or refunded. */
export async function refundWalletPayment(orderId: string): Promise<number> {
  return inTransaction(async (tx) => {
    const row = (await tx.execute({ sql: "SELECT reseller_id, amount_cents FROM wallet_payments WHERE order_id = ? AND refunded = 0", args: [orderId] })).rows[0];
    if (!row) return 0;
    const flagged = await tx.execute({ sql: "UPDATE wallet_payments SET refunded = 1 WHERE order_id = ? AND refunded = 0", args: [orderId] });
    if (!flagged.rowsAffected) return 0;
    const cents = Number(row.amount_cents);
    await tx.execute({ sql: "UPDATE resellers SET balance_cents = balance_cents + ? WHERE id = ?", args: [cents, Number(row.reseller_id)] });
    await ledger(tx, Number(row.reseller_id), cents, "refund", orderId, "Refund for website order");
    return cents;
  });
}

/** Returns any balance payment for an order (API or website) to its account, once. */
export async function refundToBalance(orderId: string): Promise<number> {
  return (await refundApiOrder(orderId)) + (await refundWalletPayment(orderId));
}

/**
 * Takes a returned payment from the balance again, when a cancelled or refunded order is reopened.
 * `cents` is 0 when nothing was returned. Refuses if the balance no longer covers it.
 */
export async function chargeBalanceAgain(orderId: string): Promise<{ ok: true; cents: number } | { ok: false; cents: number }> {
  return inTransaction(async (tx) => {
    for (const [table, amount] of [["wallet_payments", "amount_cents"], ["api_orders", "charge_cents"]] as const) {
      const row = (await tx.execute({ sql: `SELECT reseller_id, ${amount} AS cents FROM ${table} WHERE order_id = ? AND refunded = 1`, args: [orderId] })).rows[0];
      if (!row) continue;
      const cents = Number(row.cents);
      const id = Number(row.reseller_id);
      const paid = await tx.execute({ sql: "UPDATE resellers SET balance_cents = balance_cents - ? WHERE id = ? AND balance_cents >= ?", args: [cents, id, cents] });
      if (!paid.rowsAffected) return { ok: false as const, cents };
      await tx.execute({ sql: `UPDATE ${table} SET refunded = 0 WHERE order_id = ?`, args: [orderId] });
      await ledger(tx, id, -cents, "order", orderId, "Charged again: order reopened");
      return { ok: true as const, cents };
    }
    return { ok: true as const, cents: 0 };
  });
}

/** Whether a website order was paid from a balance, for the admin order page. */
export async function walletPaymentFor(orderId: string): Promise<{ resellerId: number; amountCents: number; refunded: boolean } | undefined> {
  const r = await one("SELECT reseller_id, amount_cents, refunded FROM wallet_payments WHERE order_id = ?", [orderId]);
  return r ? { resellerId: Number(r.reseller_id), amountCents: Number(r.amount_cents), refunded: Number(r.refunded) === 1 } : undefined;
}
