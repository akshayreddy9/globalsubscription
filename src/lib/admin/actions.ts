"use server";

import { refresh, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import type { Category } from "@/lib/catalog/types";
import { categorySchema, contentSchema, policySchema, productSchema, slugSchema, toProduct } from "@/lib/catalog/schema";
import * as ops from "@/lib/db/ops";
import * as repo from "@/lib/db/repo";
import * as resellers from "@/lib/db/resellers";
import { MAX_DISCOUNT_PCT, refundsReseller } from "@/lib/reseller/logic";
import { formatUsd } from "@/lib/money";
import { isOrderStatus, statusInfo } from "@/lib/orders/pricing";
import { clearRouteIndex } from "@/lib/route-index";
import { emailBalance, emailCustomer, updateFor } from "@/lib/order-emails";
import { siteSettingsSchema } from "@/lib/settings/schema";
import { TAGS } from "@/lib/tags";
import { requireAdmin, signIn, signOut } from "./auth";
import { checkForm, FIELD_NAMES } from "./check";
import { isTimeZone } from "./time";
import { credentialsEnabled, sealText, unseal, unsealText, type SignInDetails } from "@/lib/credentials";
import { deleteLogin, deleteSignIn, markSignInViewed, readSealedLogin, readSealedSignIn, saveSealedLogin } from "@/lib/db/credentials";
import { closeStuckTopUp } from "@/lib/db/crypto";

/*
 * Every admin write. Each action re-checks the session, validates its input with zod, writes
 * through the repo, then expires the cache tags that the change affects so the storefront
 * shows it on the next request — no redeploy, no code change.
 */

export type ActionResult = { ok: true; message?: string; id?: string } | { ok: false; errors: Record<string, string> };

/** Added to a result so the team knows whether the customer heard about it. */
const MAIL_NOTE = { sent: " The customer was emailed.", failed: " The email to the customer couldn't be sent, so message them yourself.", skipped: "" };

const fail = (message: string, field = "_"): ActionResult => ({ ok: false, errors: { [field]: message } });

const moved = (from: string | null, to: string, section: string) => (from && from !== to ? `Saved. The old address /${section}/${from} now redirects here.` : undefined);

function expire(...tags: (keyof typeof TAGS)[]) {
  for (const t of tags) updateTag(TAGS[t]);
  clearRouteIndex();
  // Admin pages read the database directly; re-render the current one with fresh data.
  refresh();
}

/* ---------- Session ---------- */

export async function loginAction(_prev: { error?: string } | undefined, form: FormData): Promise<{ error?: string }> {
  const result = await signIn(String(form.get("password") ?? ""));
  if (!result.ok) return { error: result.error };
  const next = String(form.get("next") ?? "");
  // Only same-site admin paths, never an open redirect.
  redirect(next.startsWith("/admin") && !next.startsWith("//") ? next : "/admin");
}

export async function logoutAction(): Promise<void> {
  await signOut();
  redirect("/admin/login");
}

/* ---------- Products ---------- */

export async function saveProductAction(input: unknown, existingId: string | null): Promise<ActionResult> {
  await requireAdmin();
  const parsed = checkForm(productSchema, input, FIELD_NAMES.product);
  if (!parsed.ok) return parsed;
  const data = parsed.data;

  const categories = await repo.readCategories();
  if (!categories.some((c) => c.slug === data.category)) return fail("Pick a category that exists.", "category");
  if (await repo.slugTaken(data.slug, existingId ?? undefined)) return fail("Another product already uses this URL.", "slug");
  const existing = existingId ? await repo.readProductById(existingId) : undefined;
  if (existingId && !existing) return fail("This product no longer exists.");

  const id = existing?.product.id ?? `p_${crypto.randomUUID().slice(0, 8)}`;
  const { product, active } = toProduct(data, id);
  await repo.writeProduct(product, active);
  expire("catalog", "redirects");
  return { ok: true, id, message: existing && existing.product.slug !== product.slug ? `Saved. The old URL /product/${existing.product.slug} now redirects here.` : "Saved — live on the store." };
}

export async function deleteProductAction(id: string): Promise<ActionResult> {
  await requireAdmin();
  await repo.deleteProduct(id);
  expire("catalog");
  return { ok: true, message: "Product deleted." };
}

export async function setProductActiveAction(id: string, active: boolean): Promise<ActionResult> {
  await requireAdmin();
  await repo.setProductActive(id, active);
  expire("catalog");
  return { ok: true, message: active ? "Product is live." : "Product hidden from the store." };
}

export async function setPlanStockAction(id: string, planId: string, inStock: boolean): Promise<ActionResult> {
  await requireAdmin();
  await repo.updatePlanStock(id, planId, inStock);
  expire("catalog");
  return { ok: true };
}

export async function reorderAction(table: "products" | "categories" | "policies", keys: string[]): Promise<ActionResult> {
  await requireAdmin();
  if (!["products", "categories", "policies"].includes(table) || !Array.isArray(keys) || keys.some((k) => typeof k !== "string")) return fail("Invalid order.");
  await repo.reorder(table, keys);
  expire(table === "policies" ? "content" : "catalog");
  return { ok: true, message: "Order saved." };
}

/* ---------- Categories ---------- */

export async function saveCategoryAction(input: unknown, previousSlug: string | null): Promise<ActionResult> {
  await requireAdmin();
  const parsed = checkForm(categorySchema, input, FIELD_NAMES.category);
  if (!parsed.ok) return parsed;
  const category: Category = parsed.data;
  const existing = await repo.readCategories();
  if (category.slug !== previousSlug && existing.some((c) => c.slug === category.slug)) return fail("Another category already uses this URL.", "slug");
  await repo.writeCategory(category, previousSlug ?? undefined);
  expire("catalog");
  return { ok: true, id: category.slug, message: moved(previousSlug, category.slug, "category") ?? "Category saved." };
}

export async function deleteCategoryAction(slug: string): Promise<ActionResult> {
  await requireAdmin();
  const r = await repo.deleteCategory(slug);
  if (!r.ok) return fail(r.reason ?? "Can't delete this category.");
  expire("catalog");
  return { ok: true, message: "Category deleted." };
}

/* ---------- Settings & content ---------- */

export async function saveSettingsAction(input: unknown): Promise<ActionResult> {
  await requireAdmin();
  // Settings fields are nested, so errors are keyed "contact.email" rather than just "contact".
  const parsed = checkForm(siteSettingsSchema, input, FIELD_NAMES.settings, true);
  if (!parsed.ok) return parsed;
  // Checked here, not in the schema: a zone saved earlier must never make all settings unreadable.
  if (!isTimeZone(parsed.data.supportHours.timeZone)) return fail("Pick a time zone from the list, e.g. Asia/Kolkata.", "supportHours.timeZone");
  await repo.writeSettings(parsed.data);
  expire("settings");
  return { ok: true, message: "Settings saved — live on the store." };
}

export async function saveContentAction(input: unknown): Promise<ActionResult> {
  await requireAdmin();
  const parsed = checkForm(contentSchema, input, FIELD_NAMES.content);
  if (!parsed.ok) return parsed;
  await repo.writeContent(parsed.data);
  expire("content");
  return { ok: true, message: "Content saved." };
}

/* ---------- Policies ---------- */

export async function savePolicyAction(input: unknown, previousSlug: string | null): Promise<ActionResult> {
  await requireAdmin();
  const parsed = checkForm(policySchema, input, FIELD_NAMES.policy);
  if (!parsed.ok) return parsed;
  const existing = await repo.readPolicies();
  if (parsed.data.slug !== previousSlug && existing.some((p) => p.slug === parsed.data.slug)) return fail("Another policy already uses this URL.", "slug");
  await repo.writePolicy({ ...parsed.data, updated: new Date().toISOString().slice(0, 10) }, previousSlug ?? undefined);
  expire("content");
  return { ok: true, id: parsed.data.slug, message: moved(previousSlug, parsed.data.slug, "policies") ?? "Policy saved." };
}

export async function deletePolicyAction(slug: string): Promise<ActionResult> {
  await requireAdmin();
  await repo.deletePolicy(slug);
  expire("content");
  return { ok: true, message: "Policy deleted." };
}

/* ---------- Redirects ---------- */

export async function saveRedirectAction(from: string, to: string): Promise<ActionResult> {
  await requireAdmin();
  const f = slugSchema.safeParse(from);
  const t = slugSchema.safeParse(to);
  if (!f.success) return fail(f.error.issues[0].message, "from");
  if (!t.success) return fail(t.error.issues[0].message, "to");
  if (f.data === t.data) return fail("A URL can't redirect to itself.", "to");
  const products = await repo.readProducts({ includeInactive: true });
  if (products.some((r) => r.product.slug === f.data)) return fail("A live product uses this URL. Rename it first.", "from");
  if (!products.some((r) => r.product.slug === t.data)) return fail("No product has this URL.", "to");
  await repo.writeRedirect(f.data, t.data);
  expire("redirects");
  return { ok: true, message: `/product/${f.data} now redirects to /product/${t.data}.` };
}

export async function deleteRedirectAction(from: string): Promise<ActionResult> {
  await requireAdmin();
  await repo.deleteRedirect(from);
  expire("redirects");
  return { ok: true, message: "Redirect removed." };
}

/* ---------- Orders ---------- */

export async function updateOrderAction(id: string, patch: { status?: string; adminNote?: string; delivery?: string }): Promise<ActionResult> {
  await requireAdmin();
  const { status } = patch;
  if (status !== undefined && !isOrderStatus(status)) return fail("Unknown status.");
  if (patch.adminNote !== undefined && patch.adminNote.length > 2000) return fail("Note is too long.", "adminNote");
  if (patch.delivery !== undefined && patch.delivery.length > 2000) return fail("Delivery details are too long.", "delivery");
  const orderId = String(id);
  const before = status ? await ops.readOrder(orderId) : undefined;

  // Money that went back to the balance when the order was cancelled is taken again before the
  // order counts as paid, so it can't be handed over for free.
  let charged = 0;
  if (status === "paid" || status === "delivered") {
    const again = await resellers.chargeBalanceAgain(orderId);
    if (!again.ok) return fail(`${formatUsd(again.cents)} went back to the customer's balance when this order was stopped, and their balance no longer covers it. Add the money to their balance first.`);
    charged = again.cents;
  }
  const order = await ops.updateOrder(orderId, {
    status,
    adminNote: patch.adminNote,
    delivery: patch.delivery === undefined ? undefined : patch.delivery.trim() || null,
  });
  if (!order) return fail("This order no longer exists.");
  // A cancelled or refunded order paid from a balance (API or website) is credited back, once.
  const refunded = status && refundsReseller(status) ? await resellers.refundToBalance(order.id) : 0;
  // Paid/delivered orders feed the product page counters.
  updateTag(TAGS.orders);
  refresh();
  const kind = status && before ? updateFor(before.status, status) : null;
  const mailed = kind ? await emailCustomer(kind, order, refunded) : "skipped";
  const mailNote = MAIL_NOTE[mailed];
  const message = status ? `Marked as ${statusInfo[status].label.toLowerCase()}.${mailNote}` : patch.delivery !== undefined ? "Delivery details saved." : "Note saved.";
  if (charged) return { ok: true, message: `${message} ${formatUsd(charged)} taken from the customer's balance again.` };
  return { ok: true, message: refunded ? `${message} ${formatUsd(refunded)} returned to the customer's balance.` : message };
}

/* ---------- Logins of new ready accounts (encrypted; see lib/credentials.ts) ---------- */

/** Saves the login the customer will see on their order page once the order is delivered. */
export async function saveLoginAction(orderId: string, text: string, deliver: boolean): Promise<ActionResult> {
  await requireAdmin();
  if (!credentialsEnabled()) return fail("Password protection isn't set up (CREDENTIALS_KEY), so the login can't be stored safely.");
  const login = String(text).trim();
  if (login.length < 3) return fail("Enter the login first.");
  if (login.length > 2000) return fail("The login details are too long.");
  const order = await ops.readOrder(String(orderId));
  if (!order) return fail("This order no longer exists.");
  if (refundsReseller(order.status)) return fail("This order was stopped. Reopen it before adding a login.");
  await saveSealedLogin(order.id, sealText(login));
  if (deliver) return updateOrderAction(order.id, { status: "delivered" });
  refresh();
  return { ok: true, message: order.status === "delivered" ? "Login saved. The customer can see it on their order page now." : "Login saved. The customer can see it once the order is delivered." };
}

export async function showLoginAction(orderId: string): Promise<{ ok: true; text: string } | { ok: false; error: string }> {
  await requireAdmin();
  const row = await readSealedLogin(String(orderId));
  if (!row) return { ok: false, error: "No login is stored for this order (already deleted)." };
  try {
    return { ok: true, text: unsealText(row.sealed) };
  } catch {
    return { ok: false, error: "This login can't be decrypted: the encryption key has changed. Save it again." };
  }
}

export async function deleteLoginAction(orderId: string): Promise<ActionResult> {
  await requireAdmin();
  await deleteLogin(String(orderId));
  refresh();
  return { ok: true, message: "Login deleted." };
}

/* ---------- Stuck crypto top-ups ---------- */

/** Settles a top-up that wasn't added by itself, after checking it in NOWPayments. 0 adds nothing. */
export async function closeTopUpAction(ref: string, cents: number): Promise<ActionResult> {
  await requireAdmin();
  if (!Number.isInteger(cents) || cents < 0 || cents > 10_000_000) return fail("Enter an amount up to $100,000.");
  const done = await closeStuckTopUp(String(ref), cents);
  if (!done.ok) return fail("This payment is no longer waiting. Refresh the page.");
  refresh();
  if (done.balanceCents === null) return { ok: true, message: "Closed. Nothing was added." };
  const mailed = await emailBalance("added", done.resellerId, cents, done.balanceCents);
  return { ok: true, message: `${formatUsd(cents)} added. Their balance is now ${formatUsd(done.balanceCents)}.${MAIL_NOTE[mailed]}` };
}

/* ---------- Resellers ---------- */

const resellerSchema = z.object({
  name: z.string().trim().min(2, "Enter a name").max(80),
  contact: z.string().trim().min(3, "Add an email or WhatsApp number").max(120),
  note: z.string().trim().max(500).optional(),
  discountPct: z.number().int().min(0).max(MAX_DISCOUNT_PCT, `Discount can be at most ${MAX_DISCOUNT_PCT}%`),
  active: z.boolean().optional(),
});

export type ResellerResult = ActionResult | { ok: true; message: string; id: string; key: string };

export async function createResellerAction(input: unknown): Promise<ResellerResult> {
  await requireAdmin();
  const parsed = checkForm(resellerSchema, input, FIELD_NAMES.reseller);
  if (!parsed.ok) return parsed;
  const { id, key } = await resellers.createReseller({ name: parsed.data.name, contact: parsed.data.contact, note: parsed.data.note || null, discountPct: parsed.data.discountPct });
  refresh();
  return { ok: true, message: "Reseller created. Copy the API key now — it won't be shown again.", id: String(id), key };
}

export async function updateResellerAction(id: number, input: unknown): Promise<ActionResult> {
  await requireAdmin();
  const parsed = checkForm(resellerSchema, input, FIELD_NAMES.reseller);
  if (!parsed.ok) return parsed;
  const ok = await resellers.updateReseller(Number(id), { name: parsed.data.name, contact: parsed.data.contact, note: parsed.data.note || null, discountPct: parsed.data.discountPct, active: parsed.data.active ?? true });
  if (!ok) return fail("This reseller no longer exists.");
  refresh();
  return { ok: true, message: "Saved." };
}

export async function rotateResellerKeyAction(id: number): Promise<ResellerResult> {
  await requireAdmin();
  const key = await resellers.rotateKey(Number(id));
  if (!key) return fail("This reseller no longer exists.");
  refresh();
  return { ok: true, message: "New key created. The old key stopped working. Copy it now — it won't be shown again.", id: String(id), key };
}

const balanceSchema = z.object({
  amountCents: z.number().int().refine((v) => v !== 0, "Enter an amount").refine((v) => Math.abs(v) <= 10_000_000, "That amount is too large"),
  kind: z.enum(["topup", "adjust"]),
  note: z.string().trim().max(200).optional(),
});

export async function adjustResellerBalanceAction(id: number, input: unknown): Promise<ActionResult> {
  await requireAdmin();
  const parsed = checkForm(balanceSchema, input, FIELD_NAMES.reseller);
  if (!parsed.ok) return parsed;
  const res = await resellers.adjustBalance(Number(id), parsed.data.amountCents, parsed.data.kind, parsed.data.note || null);
  if (!res.ok) return fail(res.error, "amountCents");
  refresh();
  // Corrections and money taken off are the team's own bookkeeping; only added money is announced.
  const { kind, amountCents } = parsed.data;
  const mailed = kind === "topup" && amountCents > 0 ? await emailBalance("added", Number(id), amountCents, res.balanceCents) : "skipped";
  return { ok: true, message: `Balance is now ${formatUsd(res.balanceCents)}.${MAIL_NOTE[mailed]}` };
}

/* ---------- Reviews ---------- */

export async function moderateReviewAction(id: number, patch: { status?: "approved" | "rejected" | "pending"; reply?: string | null }): Promise<ActionResult> {
  await requireAdmin();
  if (patch.status && !["approved", "rejected", "pending"].includes(patch.status)) return fail("Unknown status.");
  if (typeof patch.reply === "string" && patch.reply.length > 1000) return fail("Reply is too long.");
  await ops.moderateReview(Number(id), { status: patch.status, reply: typeof patch.reply === "string" ? patch.reply.trim() || null : patch.reply });
  updateTag(TAGS.reviews);
  refresh();
  return { ok: true, message: patch.status === "approved" ? "Review published." : patch.status === "rejected" ? "Review hidden." : "Saved." };
}

export async function deleteReviewAction(id: number): Promise<ActionResult> {
  await requireAdmin();
  await ops.deleteReview(Number(id));
  updateTag(TAGS.reviews);
  refresh();
  return { ok: true, message: "Review deleted." };
}

/* ---------- Requests ---------- */

export async function setRequestStatusAction(id: number, status: "open" | "done" | "closed"): Promise<ActionResult> {
  await requireAdmin();
  if (!["open", "done", "closed"].includes(status)) return fail("Unknown status.");
  await ops.setRequestStatus(Number(id), status);
  refresh();
  return { ok: true };
}

export async function closeRestockAlertsAction(product: string): Promise<ActionResult> {
  await requireAdmin();
  const n = await ops.closeRestockAlerts(String(product));
  refresh();
  return { ok: true, message: `${n} alert${n === 1 ? "" : "s"} marked as done.` };
}

export async function deleteRequestAction(id: number): Promise<ActionResult> {
  await requireAdmin();
  await ops.deleteRequest(Number(id));
  refresh();
  return { ok: true };
}

/* ---------- Customer sign-in details (encrypted; see lib/credentials.ts) ---------- */

/** Decrypts an order's sign-in details for the signed-in admin and records that they were viewed. */
export async function revealSignInAction(orderId: string): Promise<{ ok: true; details: SignInDetails[] } | { ok: false; error: string }> {
  await requireAdmin();
  const row = await readSealedSignIn(String(orderId));
  if (!row) return { ok: false, error: "No sign-in details are stored for this order (already deleted)." };
  try {
    const details = unseal(row.sealed);
    await markSignInViewed(String(orderId));
    return { ok: true, details };
  } catch {
    return { ok: false, error: "These details can't be decrypted — the encryption key has changed. Ask the customer in chat." };
  }
}

export async function deleteSignInAction(orderId: string): Promise<ActionResult> {
  await requireAdmin();
  await deleteSignIn(String(orderId));
  refresh();
  return { ok: true };
}
