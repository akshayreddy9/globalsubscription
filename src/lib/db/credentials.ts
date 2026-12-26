import { KEEP_DAYS, KEEP_LOGIN_DAYS } from "@/lib/credentials";
import { one, run } from "./client";

/* Sealed sign-in details per order (see lib/credentials.ts). Only sealed text is ever stored here. */

export async function saveSealedSignIn(orderId: string, sealed: string): Promise<void> {
  await run("INSERT INTO order_credentials (order_id, sealed, created_at) VALUES (?, ?, ?) ON CONFLICT(order_id) DO UPDATE SET sealed = excluded.sealed, created_at = excluded.created_at, viewed_at = NULL", [
    orderId,
    sealed,
    new Date().toISOString(),
  ]);
}

/** The saved sign-in, unless it is past its keep time (even if the daily clean-up hasn't run yet). */
export async function readSealedSignIn(orderId: string): Promise<{ sealed: string; createdAt: string; viewedAt: string | null } | undefined> {
  const r = await one<{ sealed: string; created_at: string; viewed_at: string | null }>("SELECT sealed, created_at, viewed_at FROM order_credentials WHERE order_id = ? AND created_at >= ?", [orderId, daysAgo(KEEP_DAYS)]);
  return r ? { sealed: String(r.sealed), createdAt: String(r.created_at), viewedAt: r.viewed_at ? String(r.viewed_at) : null } : undefined;
}

export async function markSignInViewed(orderId: string): Promise<void> {
  await run("UPDATE order_credentials SET viewed_at = ? WHERE order_id = ?", [new Date().toISOString(), orderId]);
}

export async function deleteSignIn(orderId: string): Promise<void> {
  await run("DELETE FROM order_credentials WHERE order_id = ?", [orderId]);
}

const daysAgo = (days: number) => new Date(Date.now() - days * 86400_000).toISOString();

/** Removes sign-in details older than KEEP_DAYS, whatever the order's state. */
export async function purgeOldSignIns(): Promise<number> {
  return (await run("DELETE FROM order_credentials WHERE created_at < ?", [daysAgo(KEEP_DAYS)])).changes;
}

/* ---------- Logins we hand over (new ready accounts) ---------- */

export async function saveSealedLogin(orderId: string, sealed: string): Promise<void> {
  await run("INSERT INTO order_logins (order_id, sealed, created_at) VALUES (?, ?, ?) ON CONFLICT(order_id) DO UPDATE SET sealed = excluded.sealed, created_at = excluded.created_at, seen_at = NULL", [orderId, sealed, new Date().toISOString()]);
}

/** The saved login, unless it is past its keep time (even if the daily clean-up hasn't run yet). */
export async function readSealedLogin(orderId: string): Promise<{ sealed: string; createdAt: string; seenAt: string | null } | undefined> {
  const r = await one<{ sealed: string; created_at: string; seen_at: string | null }>("SELECT sealed, created_at, seen_at FROM order_logins WHERE order_id = ? AND created_at >= ?", [orderId, daysAgo(KEEP_LOGIN_DAYS)]);
  return r ? { sealed: String(r.sealed), createdAt: String(r.created_at), seenAt: r.seen_at ? String(r.seen_at) : null } : undefined;
}

export async function markLoginSeen(orderId: string): Promise<void> {
  await run("UPDATE order_logins SET seen_at = ? WHERE order_id = ?", [new Date().toISOString(), orderId]);
}

export async function deleteLogin(orderId: string): Promise<void> {
  await run("DELETE FROM order_logins WHERE order_id = ?", [orderId]);
}

export async function purgeOldLogins(): Promise<number> {
  return (await run("DELETE FROM order_logins WHERE created_at < ?", [daysAgo(KEEP_LOGIN_DAYS)])).changes;
}
