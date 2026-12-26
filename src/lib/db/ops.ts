import { connection } from "next/server";
import type { Coupon, OrderStatus, PricedLine } from "@/lib/orders/pricing";
import { dayIn } from "@/lib/admin/time";
import { all, batch, one, run } from "./client";

/*
 * Operational records: orders, reviews, requests, coupons and rate limits. Raw data access
 * only — callers validate input and check the admin session where needed.
 */

const now = () => new Date().toISOString();

/* ---------- Rate limits ---------- */

/** Records a hit and returns false once `max` hits happened in the last `windowMs`. */
export async function allow(bucket: string, max: number, windowMs: number): Promise<boolean> {
  const since = Date.now() - windowMs;
  await run("DELETE FROM hits WHERE at < ?", [Date.now() - 24 * 3600_000]);
  const n = await one<{ n: number }>("SELECT COUNT(*) AS n FROM hits WHERE bucket = ? AND at >= ?", [bucket, since]);
  if (Number(n?.n ?? 0) >= max) return false;
  await run("INSERT INTO hits (bucket, at) VALUES (?, ?)", [bucket, Date.now()]);
  return true;
}

/* ---------- Orders ---------- */

export interface Order {
  id: string;
  createdAt: string;
  updatedAt: string;
  status: OrderStatus;
  channel: string;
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
  adminNote: string | null;
  deliveredAt: string | null;
  reviewToken: string | null;
  /** What was delivered (activation link, code…). Shown to resellers through the API. */
  delivery: string | null;
  /** Which account to set the plan up on: "Own account: name@example.com" or "New ready account". */
  account: string | null;
}

type OrderRow = Record<string, unknown>;

function toOrder(r: OrderRow): Order {
  return {
    id: String(r.id),
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at),
    status: String(r.status) as OrderStatus,
    channel: String(r.channel),
    customerName: String(r.customer_name),
    customerEmail: String(r.customer_email),
    customerPhone: (r.customer_phone as string | null) ?? null,
    country: (r.country as string | null) ?? null,
    lines: JSON.parse(String(r.lines)) as PricedLine[],
    subtotalCents: Number(r.subtotal_cents),
    discountCents: Number(r.discount_cents),
    totalCents: Number(r.total_cents),
    coupon: (r.coupon as string | null) ?? null,
    note: (r.note as string | null) ?? null,
    adminNote: (r.admin_note as string | null) ?? null,
    deliveredAt: (r.delivered_at as string | null) ?? null,
    reviewToken: (r.review_token as string | null) ?? null,
    delivery: (r.delivery as string | null) ?? null,
    account: (r.account as string | null) ?? null,
  };
}

export type NewOrder = Pick<Order, "id" | "channel" | "customerName" | "customerEmail" | "customerPhone" | "country" | "lines" | "subtotalCents" | "discountCents" | "totalCents" | "coupon" | "note"> & { account?: string | null };

/**
 * Saves an order. A coupon use is reserved first with a conditional update (so two customers
 * can't both take the last use), and released again if the order can't be saved.
 */
export async function insertOrder(o: NewOrder): Promise<{ ok: true } | { ok: false; reason: "duplicate_id" | "coupon_used_up" }> {
  if (await one("SELECT id FROM orders WHERE id = ?", [o.id])) return { ok: false, reason: "duplicate_id" };
  const t = now();
  const statements = [];
  if (o.coupon) {
    const res = await run("UPDATE coupons SET uses = uses + 1 WHERE code = ? AND active = 1 AND (max_uses IS NULL OR uses < max_uses)", [o.coupon]);
    if (res.changes === 0) return { ok: false, reason: "coupon_used_up" };
  }
  statements.push({
    sql: `INSERT INTO orders (id, created_at, updated_at, status, channel, customer_name, customer_email, customer_phone, country, lines, subtotal_cents, discount_cents, total_cents, coupon, note, account)
          VALUES (?, ?, ?, 'new', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    args: [o.id, t, t, o.channel, o.customerName, o.customerEmail.toLowerCase(), o.customerPhone, o.country, JSON.stringify(o.lines), o.subtotalCents, o.discountCents, o.totalCents, o.coupon, o.note, o.account ?? null],
  });
  try {
    await batch(statements);
  } catch (err) {
    if (o.coupon) await run("UPDATE coupons SET uses = MAX(0, uses - 1) WHERE code = ?", [o.coupon]);
    throw err;
  }
  return { ok: true };
}

export async function readOrder(id: string): Promise<Order | undefined> {
  const r = await one<OrderRow>("SELECT * FROM orders WHERE id = ?", [id]);
  return r ? toOrder(r) : undefined;
}

function orderFilter(opts: { status?: string; q?: string }): { where: string; args: string[] } {
  const where: string[] = [];
  const args: string[] = [];
  if (opts.status) {
    where.push("status = ?");
    args.push(opts.status);
  }
  if (opts.q) {
    // Also what was bought, and the account to activate (`link` is where API orders keep it).
    where.push(`(id LIKE ? OR customer_email LIKE ? OR customer_name LIKE ? OR customer_phone LIKE ? OR account LIKE ?
      OR EXISTS (SELECT 1 FROM json_each(orders.lines) l WHERE json_extract(l.value, '$.title') || ' ' || json_extract(l.value, '$.planLabel') LIKE ?)
      OR id IN (SELECT order_id FROM api_orders WHERE link LIKE ?))`);
    const like = `%${opts.q}%`;
    args.push(like, like, like, like, like, like, like);
  }
  return { where: where.length ? `WHERE ${where.join(" AND ")}` : "", args };
}

export async function readOrders(opts: { status?: string; q?: string; limit?: number; offset?: number } = {}): Promise<Order[]> {
  const { where, args } = orderFilter(opts);
  const rows = await all<OrderRow>(`SELECT * FROM orders ${where} ORDER BY created_at DESC, id DESC LIMIT ? OFFSET ?`, [...args, opts.limit ?? 200, opts.offset ?? 0]);
  return rows.map(toOrder);
}

export async function countOrders(opts: { status?: string; q?: string } = {}): Promise<number> {
  const { where, args } = orderFilter(opts);
  return Number((await one<{ n: number }>(`SELECT COUNT(*) AS n FROM orders ${where}`, args))?.n ?? 0);
}

/**
 * Changes only the fields given. A note saved while a payment notification marks the order paid
 * must not write the old status back.
 */
export async function updateOrder(id: string, patch: { status?: OrderStatus; adminNote?: string; delivery?: string | null }): Promise<Order | undefined> {
  const t = now();
  const sets = ["updated_at = ?"];
  const args: (string | null)[] = [t];
  if (patch.adminNote !== undefined) {
    sets.push("admin_note = ?");
    args.push(patch.adminNote);
  }
  if (patch.delivery !== undefined) {
    sets.push("delivery = ?");
    args.push(patch.delivery);
  }
  if (patch.status) {
    sets.push("status = ?");
    args.push(patch.status);
    if (patch.status === "delivered") {
      // The review link is created the first time an order is delivered, and kept afterwards.
      sets.push("delivered_at = COALESCE(delivered_at, ?)", "review_token = COALESCE(review_token, ?)");
      args.push(t, crypto.randomUUID().replace(/-/g, ""));
    }
  }
  const res = await run(`UPDATE orders SET ${sets.join(", ")} WHERE id = ?`, [...args, id]);
  if (!res.changes) return undefined;
  const stopped = patch.status === "cancelled" || patch.status === "refunded";
  // The customer's sign-in details are only needed until the order is done.
  if (stopped || patch.status === "delivered") await run("DELETE FROM order_credentials WHERE order_id = ?", [id]);
  if (stopped) await run("DELETE FROM order_logins WHERE order_id = ?", [id]);
  return readOrder(id);
}

export async function orderStats(): Promise<{ newCount: number; awaiting: number; toDeliver: number; toCheck: number; paid30Cents: number; orders30: number; delivered: number }> {
  await connection(); // depends on the current time, so always computed per request
  const since = new Date(Date.now() - 30 * 86400_000).toISOString();
  const r = await one<Record<string, number>>(
    `SELECT
       SUM(CASE WHEN status = 'new' THEN 1 ELSE 0 END) AS new_count,
       SUM(CASE WHEN status = 'awaiting_payment' THEN 1 ELSE 0 END) AS awaiting,
       SUM(CASE WHEN status = 'paid' THEN 1 ELSE 0 END) AS to_deliver,
       SUM(CASE WHEN status IN ('paid','delivered') AND created_at >= ? THEN total_cents ELSE 0 END) AS paid30,
       SUM(CASE WHEN status IN ('paid','delivered') AND created_at >= ? THEN 1 ELSE 0 END) AS orders30,
       SUM(CASE WHEN status = 'delivered' THEN 1 ELSE 0 END) AS delivered,
       (SELECT COUNT(*) FROM orders o JOIN crypto_payments c ON c.kind = 'order' AND c.order_id = o.id
         WHERE o.status IN ('new','awaiting_payment') AND c.status IN ('partially_paid','mismatch','redeposit')) AS to_check
     FROM orders`,
    [since, since],
  );
  return { newCount: Number(r?.new_count ?? 0), awaiting: Number(r?.awaiting ?? 0), toDeliver: Number(r?.to_deliver ?? 0), toCheck: Number(r?.to_check ?? 0), paid30Cents: Number(r?.paid30 ?? 0), orders30: Number(r?.orders30 ?? 0), delivered: Number(r?.delivered ?? 0) };
}

export interface DayTotal {
  /** Date in the store's time zone, YYYY-MM-DD. */
  date: string;
  orders: number;
  paidCents: number;
}

/** Orders placed per day (all statuses except cancelled) and paid revenue, oldest first, with days starting at midnight in `timeZone`. */
export async function dailyOrderTotals(days: number, timeZone: string): Promise<DayTotal[]> {
  await connection();
  const at = new Date();
  const since = new Date(at.getTime() - (days + 1) * 86400_000).toISOString();
  const rows = await all<{ created_at: string; status: string; total_cents: number }>("SELECT created_at, status, total_cents FROM orders WHERE created_at >= ?", [since]);
  return totalsByDay(rows.map((r) => ({ createdAt: String(r.created_at), status: String(r.status), totalCents: Number(r.total_cents) })), days, timeZone, at);
}

export function totalsByDay(orders: { createdAt: string; status: string; totalCents: number }[], days: number, timeZone: string, at: Date): DayTotal[] {
  const today = Date.parse(`${dayIn(at, timeZone)}T00:00:00Z`);
  const totals = Array.from({ length: days }, (_, i) => ({ date: new Date(today - (days - 1 - i) * 86400_000).toISOString().slice(0, 10), orders: 0, paidCents: 0 }));
  const byDate = new Map(totals.map((d) => [d.date, d]));
  for (const o of orders) {
    const d = byDate.get(dayIn(new Date(o.createdAt), timeZone));
    if (!d) continue;
    if (o.status !== "cancelled") d.orders += 1;
    if (o.status === "paid" || o.status === "delivered") d.paidCents += o.totalCents;
  }
  return totals;
}

/** Paid or delivered orders per product in the last `days` days (for honest "ordered N times" counters). */
export async function recentOrderCounts(days = 30): Promise<Record<string, number>> {
  const since = new Date(Date.now() - days * 86400_000).toISOString();
  const rows = await all<{ lines: string }>("SELECT lines FROM orders WHERE status IN ('paid','delivered') AND created_at >= ?", [since]);
  const counts: Record<string, number> = {};
  for (const r of rows) for (const l of JSON.parse(r.lines) as PricedLine[]) counts[l.slug] = (counts[l.slug] ?? 0) + 1;
  return counts;
}

/* ---------- Reviews ---------- */

export type ReviewStatus = "pending" | "approved" | "rejected";

export interface Review {
  id: number;
  createdAt: string;
  productSlug: string;
  orderId: string;
  name: string;
  country: string | null;
  rating: number;
  body: string;
  status: ReviewStatus;
  reply: string | null;
}

function toReview(r: Record<string, unknown>): Review {
  return {
    id: Number(r.id),
    createdAt: String(r.created_at),
    productSlug: String(r.product_slug),
    orderId: String(r.order_id),
    name: String(r.name),
    country: (r.country as string | null) ?? null,
    rating: Number(r.rating),
    body: String(r.body),
    status: String(r.status) as ReviewStatus,
    reply: (r.reply as string | null) ?? null,
  };
}

export async function readOrderByReviewToken(token: string): Promise<Order | undefined> {
  if (!/^[a-f0-9]{32}$/.test(token)) return undefined;
  const r = await one<OrderRow>("SELECT * FROM orders WHERE review_token = ? AND status = 'delivered'", [token]);
  return r ? toOrder(r) : undefined;
}

export async function reviewsForOrder(orderId: string): Promise<Review[]> {
  return (await all("SELECT * FROM reviews WHERE order_id = ?", [orderId])).map(toReview);
}

/** One review per product per order; re-submitting replaces it and sends it back to moderation. */
export async function upsertReview(r: Pick<Review, "productSlug" | "orderId" | "name" | "country" | "rating" | "body">): Promise<void> {
  await run(
    `INSERT INTO reviews (created_at, product_slug, order_id, name, country, rating, body, status) VALUES (?, ?, ?, ?, ?, ?, ?, 'pending')
     ON CONFLICT(order_id, product_slug) DO UPDATE SET name = excluded.name, country = excluded.country, rating = excluded.rating, body = excluded.body, status = 'pending', created_at = excluded.created_at`,
    [now(), r.productSlug, r.orderId, r.name, r.country, r.rating, r.body],
  );
}

export async function readReviews(opts: { status?: ReviewStatus; productSlug?: string } = {}): Promise<Review[]> {
  const where: string[] = [];
  const args: string[] = [];
  if (opts.status) {
    where.push("status = ?");
    args.push(opts.status);
  }
  if (opts.productSlug) {
    where.push("product_slug = ?");
    args.push(opts.productSlug);
  }
  return (await all(`SELECT * FROM reviews ${where.length ? `WHERE ${where.join(" AND ")}` : ""} ORDER BY created_at DESC LIMIT 500`, args)).map(toReview);
}

export async function moderateReview(id: number, patch: { status?: ReviewStatus; reply?: string | null }): Promise<void> {
  const r = await one<Record<string, unknown>>("SELECT status, reply FROM reviews WHERE id = ?", [id]);
  if (!r) return;
  await run("UPDATE reviews SET status = ?, reply = ? WHERE id = ?", [patch.status ?? String(r.status), patch.reply === undefined ? (r.reply as string | null) : patch.reply, id]);
}

export async function deleteReview(id: number): Promise<void> {
  await run("DELETE FROM reviews WHERE id = ?", [id]);
}

/* ---------- Requests (wanted products and restock alerts) ---------- */

/** "message" is one from the contact form: `product` holds who wrote it, `note` the message. */
export type RequestKind = "request" | "restock" | "message";
export type RequestStatus = "open" | "done" | "closed";

export interface StoreRequest {
  id: number;
  createdAt: string;
  kind: RequestKind;
  product: string;
  productSlug: string | null;
  contact: string;
  country: string | null;
  note: string | null;
  status: RequestStatus;
}

export async function insertRequest(r: Omit<StoreRequest, "id" | "createdAt" | "status">): Promise<void> {
  // A repeat restock alert from the same contact for the same plan is ignored.
  if (r.kind === "restock" && (await one("SELECT id FROM requests WHERE kind = 'restock' AND product_slug = ? AND product = ? AND contact = ? AND status = 'open'", [r.productSlug, r.product, r.contact]))) return;
  await run("INSERT INTO requests (created_at, kind, product, product_slug, contact, country, note) VALUES (?, ?, ?, ?, ?, ?, ?)", [now(), r.kind, r.product, r.productSlug, r.contact, r.country, r.note]);
}

export async function readRequests(opts: { status?: RequestStatus; kind?: RequestKind } = {}): Promise<StoreRequest[]> {
  const where: string[] = [];
  const args: string[] = [];
  if (opts.status) {
    where.push("status = ?");
    args.push(opts.status);
  }
  if (opts.kind) {
    where.push("kind = ?");
    args.push(opts.kind);
  }
  const rows = await all<Record<string, unknown>>(`SELECT * FROM requests ${where.length ? `WHERE ${where.join(" AND ")}` : ""} ORDER BY created_at DESC LIMIT 500`, args);
  return rows.map((r) => ({
    id: Number(r.id),
    createdAt: String(r.created_at),
    kind: String(r.kind) as RequestKind,
    product: String(r.product),
    productSlug: (r.product_slug as string | null) ?? null,
    contact: String(r.contact),
    country: (r.country as string | null) ?? null,
    note: (r.note as string | null) ?? null,
    status: String(r.status) as RequestStatus,
  }));
}

export async function setRequestStatus(id: number, status: RequestStatus): Promise<void> {
  await run("UPDATE requests SET status = ? WHERE id = ?", [status, id]);
}

/** Marks the open restock alerts for one plan as done (after the team has messaged them). `product` is "Product — plan", as saved. */
export async function closeRestockAlerts(product: string): Promise<number> {
  return (await run("UPDATE requests SET status = 'done' WHERE kind = 'restock' AND product = ? AND status = 'open'", [product])).changes;
}

export async function deleteRequest(id: number): Promise<void> {
  await run("DELETE FROM requests WHERE id = ?", [id]);
}

/* ---------- Coupons ---------- */

function toCoupon(r: Record<string, unknown>): Coupon {
  return {
    code: String(r.code),
    kind: String(r.kind) as Coupon["kind"],
    value: Number(r.value),
    active: Boolean(r.active),
    minCents: Number(r.min_cents),
    maxUses: r.max_uses === null || r.max_uses === undefined ? null : Number(r.max_uses),
    uses: Number(r.uses),
    expiresAt: (r.expires_at as string | null) ?? null,
    note: (r.note as string | null) ?? null,
  };
}

export async function readCoupon(code: string): Promise<Coupon | undefined> {
  const r = await one<Record<string, unknown>>("SELECT * FROM coupons WHERE code = ?", [code]);
  return r ? toCoupon(r) : undefined;
}

export async function writeCoupon(c: Omit<Coupon, "uses">, previousCode?: string): Promise<void> {
  const statements = [];
  if (previousCode && previousCode !== c.code) statements.push({ sql: "UPDATE coupons SET code = ? WHERE code = ?", args: [c.code, previousCode] });
  statements.push({
    sql: `INSERT INTO coupons (code, kind, value, active, min_cents, max_uses, expires_at, note, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
          ON CONFLICT(code) DO UPDATE SET kind = excluded.kind, value = excluded.value, active = excluded.active, min_cents = excluded.min_cents, max_uses = excluded.max_uses, expires_at = excluded.expires_at, note = excluded.note`,
    args: [c.code, c.kind, c.value, c.active ? 1 : 0, c.minCents, c.maxUses, c.expiresAt, c.note, now()],
  });
  await batch(statements);
}

export async function openCounts(): Promise<{ pendingReviews: number; openRequests: number; restockByProduct: Record<string, number> }> {
  const [rev, req, restock] = await Promise.all([
    one<{ n: number }>("SELECT COUNT(*) AS n FROM reviews WHERE status = 'pending'"),
    one<{ n: number }>("SELECT COUNT(*) AS n FROM requests WHERE status = 'open'"),
    all<{ slug: string; n: number }>("SELECT product_slug AS slug, COUNT(*) AS n FROM requests WHERE kind = 'restock' AND status = 'open' AND product_slug IS NOT NULL GROUP BY product_slug"),
  ]);
  return { pendingReviews: Number(rev?.n ?? 0), openRequests: Number(req?.n ?? 0), restockByProduct: Object.fromEntries(restock.map((r) => [r.slug, Number(r.n)])) };
}
