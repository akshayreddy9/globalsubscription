import { KEEP_DAYS } from "@/lib/credentials";
import { one, run } from "./client";

/* Sealed sign-in details per order (see lib/credentials.ts). Only sealed text is ever stored here. */

export async function saveSealedSignIn(orderId: string, sealed: string): Promise<void> {
  await run("INSERT INTO order_credentials (order_id, sealed, created_at) VALUES (?, ?, ?) ON CONFLICT(order_id) DO UPDATE SET sealed = excluded.sealed, created_at = excluded.created_at, viewed_at = NULL", [
    orderId,
    sealed,
    new Date().toISOString(),
  ]);
}

export async function readSealedSignIn(orderId: string): Promise<{ sealed: string; createdAt: string; viewedAt: string | null } | undefined> {
  const r = await one<{ sealed: string; created_at: string; viewed_at: string | null }>("SELECT sealed, created_at, viewed_at FROM order_credentials WHERE order_id = ?", [orderId]);
  return r ? { sealed: String(r.sealed), createdAt: String(r.created_at), viewedAt: r.viewed_at ? String(r.viewed_at) : null } : undefined;
}

export async function markSignInViewed(orderId: string): Promise<void> {
  await run("UPDATE order_credentials SET viewed_at = ? WHERE order_id = ?", [new Date().toISOString(), orderId]);
}

export async function deleteSignIn(orderId: string): Promise<void> {
  await run("DELETE FROM order_credentials WHERE order_id = ?", [orderId]);
}

/** Removes sign-in details older than KEEP_DAYS, whatever the order's state. */
export async function purgeOldSignIns(): Promise<void> {
  await run("DELETE FROM order_credentials WHERE created_at < ?", [new Date(Date.now() - KEEP_DAYS * 86400_000).toISOString()]);
}
