import { after } from "next/server";
import { isCountryCode } from "@/config/countries";
import { deliveryLabels, isAvailableIn } from "@/lib/catalog/logic";
import type { Product } from "@/lib/catalog/types";
import { credentialsEnabled, seal } from "@/lib/credentials";
import { saveSealedSignIn } from "@/lib/db/credentials";
import { readCategories, readProducts, readSettings } from "@/lib/db/repo";
import { placeApiOrder, readApiOrders, serviceByNumber, serviceNumbers, type ApiOrderView, type Reseller } from "@/lib/db/resellers";
import { alertOrder } from "@/lib/order-emails";
import { makeOrderId, priceCart } from "@/lib/orders/pricing";
import { apiStatus, ratePer1000, resellerUnitCents, toId, toIdList, usd } from "./logic";

/*
 * The reseller API's actions. Responses use the field names reseller panels expect
 * (service, name, type, category, rate, min, max, refill, cancel / order / charge, status,
 * remains, currency / balance), plus a few extra fields that are ignored by panels that
 * don't need them (price, description, countries, delivery).
 */

export type Json = Record<string, unknown> | unknown[];

const MAX_GIFT_QTY = 5;

/** Services a reseller can order: every in-stock plan of every visible product, at their price. */
export async function listServices(reseller: Reseller): Promise<Json> {
  const [rows, categories] = await Promise.all([readProducts(), readCategories()]);
  const catName = Object.fromEntries(categories.map((c) => [c.slug, c.name]));
  const products = rows.map((r) => r.product);
  const nums = await serviceNumbers(products.flatMap((p) => p.plans.map((plan) => ({ productId: p.id, planId: plan.id }))));
  const out: Record<string, unknown>[] = [];
  for (const p of products) {
    for (const plan of p.plans) {
      if (!plan.inStock) continue;
      const unit = resellerUnitCents(plan.priceCents, reseller.discountPct);
      out.push({
        service: nums.get(`${p.id}:${plan.id}`),
        name: `${p.title} — ${plan.label}`,
        type: "Default",
        category: catName[p.category] ?? p.category,
        rate: ratePer1000(unit),
        min: "1",
        max: String(plan.months ? 1 : MAX_GIFT_QTY),
        refill: false,
        cancel: false,
        price: usd(unit),
        description: `${p.tagline} Delivery: ${deliveryLabels[p.delivery.method].short.toLowerCase()} — ${p.delivery.time} Put the customer's account email (or order reference) in "link".`,
        countries: availabilityText(p),
      });
    }
  }
  return out;
}

function availabilityText(p: Product): string {
  const a = p.availability;
  if (a.kind === "worldwide") return "worldwide";
  return `${a.kind === "only" ? "only" : "except"}: ${a.countries.join(",")}`;
}

/**
 * The customer's sign-in, sealed like the website checkout does (see lib/credentials.ts). Optional:
 * without a password the team arranges the sign-in with the reseller. Checked before any money moves.
 */
function readSignIn(params: Record<string, string>, link: string): { sealed: string | null } | { error: string } {
  if (params.secret_in_url) return { error: "Send password and backup_code in the POST body, never in the URL" };
  const password = params.password ?? "";
  const login = (params.login ?? "").trim() || link;
  const backupCode = (params.backup_code ?? "").trim();
  if (!password) return backupCode || params.login ? { error: "Incorrect password: send it together with login or backup_code" } : { sealed: null };
  if (password.length > 200) return { error: "Incorrect password: at most 200 characters" };
  if (login.length < 3 || login.length > 200) return { error: "Incorrect login: 3–200 characters" };
  if (backupCode.length > 120) return { error: "Incorrect backup_code: at most 120 characters" };
  if (!credentialsEnabled()) return { error: "Passwords can't be accepted right now. Send the order without one and message us" };
  return { sealed: seal([{ login, password, backupCode: backupCode || undefined }]) };
}

/** action=add — places an order paid from the reseller's balance. */
export async function addOrder(reseller: Reseller, params: Record<string, string>): Promise<Json> {
  const serviceNum = toId(params.service);
  if (!serviceNum) return { error: "Incorrect service ID" };
  const link = (params.link ?? "").trim();
  if (link.length < 3 || link.length > 200) return { error: "Incorrect link: send the customer's account email or a reference (3–200 characters)" };
  const signIn = readSignIn(params, link);
  if ("error" in signIn) return signIn;
  const quantity = params.quantity === undefined || params.quantity === "" ? 1 : toId(params.quantity);
  if (!quantity) return { error: "Incorrect quantity" };

  const svc = await serviceByNumber(serviceNum);
  const products = (await readProducts()).map((r) => r.product);
  const product = svc && products.find((p) => p.id === svc.productId);
  const plan = product?.plans.find((p) => p.id === svc?.planId);
  if (!product || !plan) return { error: "Incorrect service ID" };
  if (!plan.inStock) return { error: "Service is out of stock" };
  const max = plan.months ? 1 : MAX_GIFT_QTY;
  if (quantity > max) return { error: `Quantity must be between 1 and ${max}` };

  const country = (params.country ?? "").trim().toUpperCase();
  if (country && !isCountryCode(country)) return { error: "Incorrect country: use a 2-letter code such as IN or US" };
  if (country && !isAvailableIn(product.availability, country)) return { error: `This service does not work in ${country}` };

  const priced = priceCart([{ slug: product.slug, planId: plan.id, qty: quantity }], products);
  if (!priced.ok) return { error: priced.error };
  const chargeCents = resellerUnitCents(plan.priceCents, reseller.discountPct) * quantity;

  const settings = await readSettings();
  for (let attempt = 0; attempt < 5; attempt++) {
    const orderId = makeOrderId(settings.orderPrefix);
    const saved = await placeApiOrder({
      reseller,
      orderId,
      serviceNum,
      link,
      quantity,
      country: country || null,
      lines: priced.lines,
      subtotalCents: priced.subtotalCents,
      chargeCents,
    });
    if (saved.ok) {
      if (signIn.sealed) {
        try {
          await saveSealedSignIn(orderId, signIn.sealed);
        } catch {
          // The order is placed and paid; the team can still ask the reseller for the sign-in.
        }
      }
      after(() => alertOrder("deliver", orderId));
      return { order: saved.num };
    }
    if (saved.reason === "funds") return { error: "Not enough funds on balance" };
  }
  return { error: "Could not create the order, please retry" };
}

function statusOf(o: ApiOrderView): Record<string, unknown> {
  const status = apiStatus(o.status as Parameters<typeof apiStatus>[0]);
  return {
    charge: usd(o.chargeCents),
    start_count: "0",
    status,
    remains: status === "Completed" ? "0" : String(o.quantity),
    currency: "USD",
    ...(status === "Completed" && o.delivery ? { delivery: o.delivery } : {}),
  };
}

/** action=status — one order (order=ID) or up to 100 (orders=1,2,3). */
export async function orderStatus(reseller: Reseller, params: Record<string, string>): Promise<Json> {
  if (params.orders !== undefined) {
    const ids = toIdList(params.orders);
    const found = new Map((await readApiOrders(reseller.id, ids)).map((o) => [o.num, o]));
    return Object.fromEntries(ids.map((id) => [String(id), found.has(id) ? statusOf(found.get(id)!) : { error: "Incorrect order ID" }]));
  }
  const id = toId(params.order);
  const [order] = id ? await readApiOrders(reseller.id, [id]) : [];
  return order ? statusOf(order) : { error: "Incorrect order ID" };
}

export function balanceOf(reseller: Reseller): Json {
  return { balance: usd(reseller.balanceCents), currency: "USD" };
}
