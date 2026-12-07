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

async function inTransaction<T>(fn: (tx: Transaction) => Promise<T>): Promise<T> {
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

async function ledger(tx: Transaction, resellerId: number, amountCents: number, kind: LedgerEntry["kind"], orderId: string | null, note: string | null): Promise<number> {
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
