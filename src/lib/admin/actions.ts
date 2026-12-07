"use server";

import { refresh, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import type { Category } from "@/lib/catalog/types";
import { categorySchema, contentSchema, issuesToErrors, policySchema, productSchema, slugSchema, toProduct } from "@/lib/catalog/schema";
import * as repo from "@/lib/db/repo";
import { clearRouteIndex } from "@/lib/route-index";
import { siteSettingsSchema } from "@/lib/settings/schema";
import { TAGS } from "@/lib/tags";
import { requireAdmin, signIn, signOut } from "./auth";

/*
 * Every admin write. Each action re-checks the session, validates its input with zod, writes
 * through the repo, then expires the cache tags that the change affects so the storefront
 * shows it on the next request — no redeploy, no code change.
 */

export type ActionResult = { ok: true; message?: string; id?: string } | { ok: false; errors: Record<string, string> };

const fail = (message: string, field = "_"): ActionResult => ({ ok: false, errors: { [field]: message } });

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
  const parsed = productSchema.safeParse(input);
  if (!parsed.success) return { ok: false, errors: issuesToErrors(parsed.error) };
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
  const parsed = categorySchema.safeParse(input);
  if (!parsed.success) return { ok: false, errors: issuesToErrors(parsed.error) };
  const category: Category = parsed.data;
  const existing = await repo.readCategories();
  if (category.slug !== previousSlug && existing.some((c) => c.slug === category.slug)) return fail("Another category already uses this URL.", "slug");
  await repo.writeCategory(category, previousSlug ?? undefined);
  expire("catalog");
  return { ok: true, id: category.slug, message: "Category saved." };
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
  const parsed = siteSettingsSchema.safeParse(input);
  if (!parsed.success) {
    // Settings fields are nested, so report "contact.email" rather than just "contact".
    const errors: Record<string, string> = {};
    for (const i of parsed.error.issues) errors[i.path.join(".") || "_"] ??= i.message;
    return { ok: false, errors };
  }
  await repo.writeSettings(parsed.data);
  expire("settings");
  return { ok: true, message: "Settings saved — live on the store." };
}

export async function saveContentAction(input: unknown): Promise<ActionResult> {
  await requireAdmin();
  const parsed = contentSchema.safeParse(input);
  if (!parsed.success) return { ok: false, errors: issuesToErrors(parsed.error) };
  await repo.writeContent(parsed.data);
  expire("content");
  return { ok: true, message: "Content saved." };
}

/* ---------- Policies ---------- */

export async function savePolicyAction(input: unknown, previousSlug: string | null): Promise<ActionResult> {
  await requireAdmin();
  const parsed = policySchema.safeParse(input);
  if (!parsed.success) return { ok: false, errors: issuesToErrors(parsed.error) };
  const existing = await repo.readPolicies();
  if (parsed.data.slug !== previousSlug && existing.some((p) => p.slug === parsed.data.slug)) return fail("Another policy already uses this URL.", "slug");
  await repo.writePolicy({ ...parsed.data, updated: new Date().toISOString().slice(0, 10) }, previousSlug ?? undefined);
  expire("content");
  return { ok: true, id: parsed.data.slug, message: "Policy saved." };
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
