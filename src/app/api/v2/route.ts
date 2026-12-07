import { allow } from "@/lib/db/ops";
import { resellerForKey } from "@/lib/db/resellers";
import { addOrder, balanceOf, listServices, orderStatus, type Json } from "@/lib/reseller/api";
import { API_ACTIONS, looksLikeApiKey, readParams, type ApiAction } from "@/lib/reseller/logic";

/*
 * Reseller API — POST /api/v2 with key=…&action=services|add|status|balance.
 * Same request and response format as common reseller panels, so other stores can import our
 * services and send their orders here automatically. Errors come back as {"error": "..."}
 * with HTTP 200, which is what those panels expect; 429 is used only for rate limiting.
 * POST only: a key in a GET query string would end up in server and proxy logs.
 */

const MINUTE = 60_000;

function json(body: Json, status = 200): Response {
  return Response.json(body, { status, headers: { "cache-control": "no-store" } });
}

function ipOf(request: Request): string {
  return (request.headers.get("x-forwarded-for")?.split(",")[0] ?? request.headers.get("x-real-ip") ?? "local").trim().slice(0, 64);
}

async function handle(request: Request): Promise<Response> {
  const params = await readParams(request);
  const key = (params.key ?? "").trim();
  const ip = ipOf(request);

  // Wrong keys are limited per address so keys can't be guessed.
  if (!looksLikeApiKey(key)) {
    if (!(await allow(`apikey-fail:${ip}`, 30, 60 * MINUTE))) return json({ error: "Too many requests" }, 429);
    return json({ error: "Invalid API key" });
  }
  const reseller = await resellerForKey(key);
  if (!reseller) {
    if (!(await allow(`apikey-fail:${ip}`, 30, 60 * MINUTE))) return json({ error: "Too many requests" }, 429);
    return json({ error: "Invalid API key" });
  }
  if (!reseller.active) return json({ error: "API access is paused for this account. Please contact us." });
  if (!(await allow(`api:${reseller.id}`, 120, MINUTE))) return json({ error: "Too many requests" }, 429);

  const action = (params.action ?? "").trim().toLowerCase();
  if (!(API_ACTIONS as readonly string[]).includes(action)) return json({ error: "Incorrect request: action must be services, add, status or balance" });

  switch (action as ApiAction) {
    case "services":
      return json(await listServices(reseller));
    case "add":
      return json(await addOrder(reseller, params));
    case "status":
      return json(await orderStatus(reseller, params));
    case "balance":
      return json(balanceOf(reseller));
  }
}

export async function POST(request: Request): Promise<Response> {
  return handle(request);
}
