import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { all, run } from "@/lib/db/client";
import { ADMIN_COOKIE, SESSION_HOURS, checkPassword, createSessionToken, verifySessionToken } from "./session";

/*
 * Server-side admin checks. The proxy already sends signed-out visitors to the login page,
 * but that check is only optimistic: every admin page and every admin action calls
 * requireAdmin() again, so a forged request can never reach a write.
 */

export async function isAdmin(): Promise<boolean> {
  return verifySessionToken((await cookies()).get(ADMIN_COOKIE)?.value);
}

export async function requireAdmin(): Promise<void> {
  if (!(await isAdmin())) redirect("/admin/login");
}

const WINDOW_MS = 15 * 60_000;
const MAX_FAILURES = 5;

async function clientIp(): Promise<string> {
  const h = await headers();
  return (h.get("x-forwarded-for")?.split(",")[0] ?? h.get("x-real-ip") ?? "local").trim().slice(0, 64);
}

/** Signs in, with at most five wrong passwords per address every 15 minutes. */
export async function signIn(password: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const ip = await clientIp();
  const since = Date.now() - WINDOW_MS;
  await run("DELETE FROM login_attempts WHERE at < ?", [since]);
  const recent = await all<{ at: number }>("SELECT at FROM login_attempts WHERE ip = ? AND at >= ?", [ip, since]);
  if (recent.length >= MAX_FAILURES) return { ok: false, error: "Too many attempts. Wait 15 minutes and try again." };

  if (!(await checkPassword(password))) {
    await run("INSERT INTO login_attempts (ip, at) VALUES (?, ?)", [ip, Date.now()]);
    const left = MAX_FAILURES - recent.length - 1;
    return { ok: false, error: left > 0 ? `Wrong password. ${left} attempt${left === 1 ? "" : "s"} left.` : "Too many attempts. Wait 15 minutes and try again." };
  }

  await run("DELETE FROM login_attempts WHERE ip = ?", [ip]);
  (await cookies()).set(ADMIN_COOKIE, await createSessionToken(), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_HOURS * 3600,
  });
  return { ok: true };
}

export async function signOut(): Promise<void> {
  (await cookies()).delete(ADMIN_COOKIE);
}
