import { headers } from "next/headers";

/** Best-effort visitor address for rate limits (first hop of x-forwarded-for behind a proxy). */
export async function clientIp(): Promise<string> {
  const h = await headers();
  return (h.get("x-forwarded-for")?.split(",")[0] ?? h.get("x-real-ip") ?? "local").trim().slice(0, 64);
}
