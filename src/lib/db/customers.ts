import { CODE_MINUTES, MAX_CODE_ATTEMPTS, SESSION_DAYS } from "@/lib/account/logic";
import type { OrderStatus } from "@/lib/orders/pricing";
import type { PricedLine } from "@/lib/orders/pricing";
import { all, one, run } from "./client";

/*
 * Optional customer accounts: passwordless sign-in codes, sessions, and the orders that
 * belong to an account (placed with its email, or paid from its balance).
 */

export interface Customer {
  id: number;
  email: string;
  createdAt: string;
}

const now = () => new Date().toISOString();

/* ---------- Sign-in codes ---------- */

export async function saveLoginCode(email: string, codeHash: string, at = Date.now()): Promise<void> {
  await run(
    "INSERT INTO login_codes (email, code_hash, expires_at, attempts) VALUES (?, ?, ?, 0) ON CONFLICT(email) DO UPDATE SET code_hash = excluded.code_hash, expires_at = excluded.expires_at, attempts = 0",
    [email, codeHash, at + CODE_MINUTES * 60_000],
  );
}

export type CodeCheck = "ok" | "wrong" | "expired" | "locked";

/** Checks a code. Each wrong guess counts; after five the code stops working. A right code is used up. */
export async function consumeLoginCode(email: string, codeHash: string, at = Date.now()): Promise<CodeCheck> {
  const row = await one<{ code_hash: string; expires_at: number; attempts: number }>("SELECT code_hash, expires_at, attempts FROM login_codes WHERE email = ?", [email]);
  if (!row || Number(row.expires_at) < at) return "expired";
  if (Number(row.attempts) >= MAX_CODE_ATTEMPTS) return "locked";
  if (row.code_hash !== codeHash) {
    await run("UPDATE login_codes SET attempts = attempts + 1 WHERE email = ?", [email]);
    return Number(row.attempts) + 1 >= MAX_CODE_ATTEMPTS ? "locked" : "wrong";
  }
  // Delete conditionally, so the same code can't sign in twice at the same moment.
  const used = await run("DELETE FROM login_codes WHERE email = ? AND code_hash = ?", [email, codeHash]);
  return used.changes ? "ok" : "expired";
}

/* ---------- Customers and sessions ---------- */

export async function customerForEmail(email: string): Promise<Customer> {
  await run("INSERT OR IGNORE INTO customers (email, created_at) VALUES (?, ?)", [email, now()]);
  await run("UPDATE customers SET last_login_at = ? WHERE email = ?", [now(), email]);
  const r = await one("SELECT id, email, created_at FROM customers WHERE email = ?", [email]);
  return { id: Number(r!.id), email: String(r!.email), createdAt: String(r!.created_at) };
}

export async function createSession(customerId: number, tokenHash: string, at = Date.now()): Promise<void> {
  await run("DELETE FROM customer_sessions WHERE expires_at < ?", [at]);
  await run("INSERT INTO customer_sessions (token_hash, customer_id, expires_at) VALUES (?, ?, ?)", [tokenHash, customerId, at + SESSION_DAYS * 86_400_000]);
}

export async function customerForSession(tokenHash: string, at = Date.now()): Promise<Customer | undefined> {
  const r = await one("SELECT c.id, c.email, c.created_at FROM customer_sessions s JOIN customers c ON c.id = s.customer_id WHERE s.token_hash = ? AND s.expires_at > ?", [tokenHash, at]);
  return r ? { id: Number(r.id), email: String(r.email), createdAt: String(r.created_at) } : undefined;
}

export async function deleteSession(tokenHash: string): Promise<void> {
  await run("DELETE FROM customer_sessions WHERE token_hash = ?", [tokenHash]);
}

/* ---------- The account's orders ---------- */

export interface AccountOrder {
  id: string;
  createdAt: string;
  status: OrderStatus;
  channel: string;
  totalCents: number;
  title: string;
  paidFromBalance: boolean;
}

/** Website orders placed with the account's email or paid from its balance (API orders are listed separately). */
export async function ordersForAccount(email: string, walletId: number | null, limit = 50): Promise<AccountOrder[]> {
  const rows = await all(
    `SELECT o.id, o.created_at, o.status, o.channel, o.total_cents, o.lines, (w.order_id IS NOT NULL) AS from_balance
     FROM orders o LEFT JOIN wallet_payments w ON w.order_id = o.id
     WHERE o.channel != 'api' AND (o.customer_email = ? OR w.reseller_id = ?)
     ORDER BY o.created_at DESC LIMIT ?`,
    [email, walletId ?? -1, limit],
  );
  return rows.map((r) => ({
    id: String(r.id),
    createdAt: String(r.created_at),
    status: String(r.status) as OrderStatus,
    channel: String(r.channel),
    totalCents: Number(r.total_cents),
    title: (JSON.parse(String(r.lines ?? "[]")) as PricedLine[]).map((l) => `${l.title} · ${l.planLabel}${l.qty > 1 ? ` × ${l.qty}` : ""}`).join(", "),
    paidFromBalance: Number(r.from_balance) === 1,
  }));
}
