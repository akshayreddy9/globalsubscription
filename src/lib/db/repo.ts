import type { Category, Faq, Product } from "@/lib/catalog/types";
import type { Policy, SafetyPoint } from "@/lib/content";
import { withDefaults, type SiteSettings } from "@/lib/settings/schema";
import { all, batch, one, run } from "./client";

/*
 * Raw data access for the catalog, content and settings. No caching here — the cached read
 * API lives in src/lib/catalog/index.ts and src/lib/data.ts, and admin actions call the
 * write functions below and then expire the matching cache tags.
 */

const now = () => new Date().toISOString();
const parse = <T>(v: unknown): T => JSON.parse(String(v)) as T;

/* ---------- Settings & content ---------- */

export interface StoreContent {
  homeFaqs: Faq[];
  safetyPoints: SafetyPoint[];
}

export async function readSettings(): Promise<SiteSettings> {
  const row = await one<{ value: string }>("SELECT value FROM settings WHERE key = 'site'");
  return withDefaults(row ? parse(row.value) : null);
}

export async function writeSettings(settings: SiteSettings): Promise<void> {
  await run("INSERT INTO settings (key, value, updated_at) VALUES ('site', ?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at", [JSON.stringify(settings), now()]);
}

export async function readContent(): Promise<StoreContent> {
  const row = await one<{ value: string }>("SELECT value FROM settings WHERE key = 'content'");
  const saved = row ? parse<Partial<StoreContent>>(row.value) : {};
  return { homeFaqs: saved.homeFaqs ?? [], safetyPoints: saved.safetyPoints ?? [] };
}

export async function writeContent(content: StoreContent): Promise<void> {
  await run("INSERT INTO settings (key, value, updated_at) VALUES ('content', ?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at", [JSON.stringify(content), now()]);
}

/* ---------- Categories ---------- */

export async function readCategories(): Promise<Category[]> {
  const rows = await all<{ data: string }>("SELECT data FROM categories ORDER BY position, slug");
  return rows.map((r) => parse<Category>(r.data));
}

export async function writeCategory(category: Category, previousSlug?: string): Promise<void> {
  const position = (await one<{ p: number }>("SELECT position AS p FROM categories WHERE slug = ?", [previousSlug ?? category.slug]))?.p ?? (await nextPosition("categories"));
  const statements = [];
  if (previousSlug && previousSlug !== category.slug) {
    statements.push({ sql: "DELETE FROM categories WHERE slug = ?", args: [previousSlug] });
    // Move products to the renamed category, inside their JSON as well.
    statements.push({ sql: "UPDATE products SET category = ?, data = json_set(data, '$.category', ?) WHERE category = ?", args: [category.slug, category.slug, previousSlug] });
    // Old links keep working: remember where the page went, without redirect chains.
    statements.push(...movePage("category", previousSlug, category.slug, now()));
  }
  statements.push(keepPage("category", category.slug));
  statements.push({ sql: "INSERT INTO categories (slug, position, data) VALUES (?, ?, ?) ON CONFLICT(slug) DO UPDATE SET data = excluded.data", args: [category.slug, position, JSON.stringify(category)] });
  await batch(statements);
}

export async function deleteCategory(slug: string): Promise<{ ok: boolean; reason?: string }> {
  const used = await one<{ n: number }>("SELECT COUNT(*) AS n FROM products WHERE category = ?", [slug]);
  if (Number(used?.n) > 0) return { ok: false, reason: `Move or delete its ${used?.n} product(s) first.` };
  await run("DELETE FROM categories WHERE slug = ?", [slug]);
  return { ok: true };
}

/* ---------- Products ---------- */

export interface ProductRow {
  product: Product;
  active: boolean;
  position: number;
}

export async function readProducts(opts: { includeInactive?: boolean } = {}): Promise<ProductRow[]> {
  const rows = await all<{ data: string; active: number; position: number }>(
    `SELECT data, active, position FROM products ${opts.includeInactive ? "" : "WHERE active = 1"} ORDER BY position, slug`,
  );
  return rows.map((r) => ({ product: parse<Product>(r.data), active: Boolean(r.active), position: Number(r.position) }));
}

export async function readProductById(id: string): Promise<ProductRow | undefined> {
  const r = await one<{ data: string; active: number; position: number }>("SELECT data, active, position FROM products WHERE id = ?", [id]);
  return r ? { product: parse<Product>(r.data), active: Boolean(r.active), position: Number(r.position) } : undefined;
}

export async function slugTaken(slug: string, exceptId?: string): Promise<boolean> {
  const r = await one("SELECT id FROM products WHERE slug = ? AND id != ?", [slug, exceptId ?? ""]);
  return Boolean(r);
}

/**
 * Inserts or updates a product. If its slug changed, the old URL is kept alive with a
 * permanent redirect so links and search rankings carry over.
 */
export async function writeProduct(product: Product, active: boolean): Promise<void> {
  const existing = await one<{ slug: string; position: number }>("SELECT slug, position FROM products WHERE id = ?", [product.id]);
  const position = existing?.position ?? (await nextPosition("products"));
  const stamped = { ...product, updatedAt: now().slice(0, 10) };
  const statements = [
    {
      sql: `INSERT INTO products (id, slug, category, position, active, data, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(id) DO UPDATE SET slug = excluded.slug, category = excluded.category, active = excluded.active, data = excluded.data, updated_at = excluded.updated_at`,
      args: [product.id, product.slug, product.category, position, active ? 1 : 0, JSON.stringify(stamped), now()],
    },
  ];
  if (existing && existing.slug !== product.slug) {
    statements.push(
      { sql: "INSERT INTO redirects (from_slug, to_slug, created_at) VALUES (?, ?, ?) ON CONFLICT(from_slug) DO UPDATE SET to_slug = excluded.to_slug", args: [existing.slug, product.slug, now()] },
      // Point older redirects at the newest slug, so there are never redirect chains.
      { sql: "UPDATE redirects SET to_slug = ? WHERE to_slug = ?", args: [product.slug, existing.slug] },
      // A product that takes back an old slug must not redirect away from itself.
      { sql: "DELETE FROM redirects WHERE from_slug = ?", args: [product.slug] },
    );
  } else {
    statements.push({ sql: "DELETE FROM redirects WHERE from_slug = ?", args: [product.slug] });
  }
  await batch(statements);
}

export async function setProductActive(id: string, active: boolean): Promise<void> {
  await run("UPDATE products SET active = ?, updated_at = ? WHERE id = ?", [active ? 1 : 0, now(), id]);
}

export async function deleteProduct(id: string): Promise<void> {
  await run("DELETE FROM products WHERE id = ?", [id]);
}

/** Saves a manual ordering (ids in display order). */
export async function reorder(table: "products" | "categories" | "policies", keys: string[]): Promise<void> {
  const key = table === "products" ? "id" : "slug";
  await batch(keys.map((k, i) => ({ sql: `UPDATE ${table} SET position = ? WHERE ${key} = ?`, args: [i, k] })));
}

/** Quick stock and price edits from the product list. */
export async function updatePlanStock(id: string, planId: string, inStock: boolean): Promise<void> {
  const row = await readProductById(id);
  if (!row) return;
  const product = { ...row.product, plans: row.product.plans.map((p) => (p.id === planId ? { ...p, inStock } : p)) };
  await writeProduct(product, row.active);
}

/* ---------- Policies ---------- */

export async function readPolicies(): Promise<Policy[]> {
  const rows = await all<{ data: string }>("SELECT data FROM policies ORDER BY position, slug");
  return rows.map((r) => parse<Policy>(r.data));
}

export async function writePolicy(policy: Policy, previousSlug?: string): Promise<void> {
  const position = (await one<{ p: number }>("SELECT position AS p FROM policies WHERE slug = ?", [previousSlug ?? policy.slug]))?.p ?? (await nextPosition("policies"));
  const statements = [];
  if (previousSlug && previousSlug !== policy.slug) {
    statements.push({ sql: "DELETE FROM policies WHERE slug = ?", args: [previousSlug] });
    // Old links keep working: remember where the page went, without redirect chains.
    statements.push(...movePage("policies", previousSlug, policy.slug, now()));
  }
  statements.push(keepPage("policies", policy.slug));
  statements.push({ sql: "INSERT INTO policies (slug, position, data) VALUES (?, ?, ?) ON CONFLICT(slug) DO UPDATE SET data = excluded.data", args: [policy.slug, position, JSON.stringify(policy)] });
  await batch(statements);
}

export async function deletePolicy(slug: string): Promise<void> {
  await run("DELETE FROM policies WHERE slug = ?", [slug]);
}

/* ---------- Redirects ---------- */

export async function readRedirects(): Promise<Record<string, string>> {
  const rows = await all<{ from_slug: string; to_slug: string }>("SELECT from_slug, to_slug FROM redirects ORDER BY from_slug");
  return Object.fromEntries(rows.map((r) => [r.from_slug, r.to_slug]));
}

export async function writeRedirect(from: string, to: string): Promise<void> {
  await run("INSERT INTO redirects (from_slug, to_slug, created_at) VALUES (?, ?, ?) ON CONFLICT(from_slug) DO UPDATE SET to_slug = excluded.to_slug", [from, to, now()]);
}

export async function deleteRedirect(from: string): Promise<void> {
  await run("DELETE FROM redirects WHERE from_slug = ?", [from]);
}

/** Sections with their own old addresses, named as in the URL. Products use `redirects`. */
export type PageSection = "category" | "policies";
export type PageRedirects = Record<PageSection, Record<string, string>>;

function movePage(section: PageSection, from: string, to: string, at: string) {
  return [
    { sql: "INSERT INTO page_redirects (section, from_slug, to_slug, created_at) VALUES (?, ?, ?, ?) ON CONFLICT(section, from_slug) DO UPDATE SET to_slug = excluded.to_slug", args: [section, from, to, at] },
    { sql: "UPDATE page_redirects SET to_slug = ? WHERE section = ? AND to_slug = ?", args: [to, section, from] },
  ];
}

/** A page that exists at an address must not redirect away from it. */
const keepPage = (section: PageSection, slug: string) => ({ sql: "DELETE FROM page_redirects WHERE section = ? AND from_slug = ?", args: [section, slug] });

/** Old category and policy addresses → current ones, per section. */
export async function readPageRedirects(): Promise<PageRedirects> {
  const rows = await all<{ section: string; from_slug: string; to_slug: string }>("SELECT section, from_slug, to_slug FROM page_redirects ORDER BY from_slug");
  const out: PageRedirects = { category: {}, policies: {} };
  for (const r of rows) if (r.section === "category" || r.section === "policies") out[r.section][r.from_slug] = r.to_slug;
  return out;
}

/* ---------- helpers ---------- */

async function nextPosition(table: "products" | "categories" | "policies"): Promise<number> {
  const r = await one<{ p: number | null }>(`SELECT MAX(position) AS p FROM ${table}`);
  return (r?.p ?? -1) + 1;
}
