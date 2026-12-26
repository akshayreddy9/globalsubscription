import type { Client, InStatement } from "@libsql/client";
import { ACCOUNT_SETUP_COPY, CATEGORY_SETUP_COPY, RETIRED_PRODUCTS, SETUP_DELIVERY, SETUP_STEPS, SETUP_WARRANTY } from "@/lib/catalog/account-setup";
import { indiaPriceCents } from "@/lib/catalog/india-pricing";
import { indiaProducts } from "@/lib/catalog/india-products";
import { categories as seedCategories, products as seedProducts } from "@/lib/catalog/seed";
import { homeFaqs, policies as seedPolicies, safetyPoints } from "@/lib/content";
import { productSlugRedirects } from "@/lib/redirects";
import { site } from "@/config/site";
import { defaultSettings, NEW_ABOUT_PARAGRAPH, OLD_ABOUT_PARAGRAPH } from "@/lib/settings/schema";

/*
 * Schema and first-run seed. Catalog entities are stored as JSON documents (validated by
 * the admin forms) with indexed columns for lookups and ordering; operational records
 * (orders, reviews, requests, coupons) get real columns.
 * Bump SCHEMA_VERSION and add a step to `upgrades` when the schema changes.
 */

const SCHEMA_VERSION = 15;

const TABLES = [
  `CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT NOT NULL, updated_at TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS categories (slug TEXT PRIMARY KEY, position INTEGER NOT NULL DEFAULT 0, data TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS products (
     id TEXT PRIMARY KEY, slug TEXT NOT NULL UNIQUE, category TEXT NOT NULL,
     position INTEGER NOT NULL DEFAULT 0, active INTEGER NOT NULL DEFAULT 1,
     data TEXT NOT NULL, updated_at TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS policies (slug TEXT PRIMARY KEY, position INTEGER NOT NULL DEFAULT 0, data TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS redirects (from_slug TEXT PRIMARY KEY, to_slug TEXT NOT NULL, created_at TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS orders (
     id TEXT PRIMARY KEY, created_at TEXT NOT NULL, updated_at TEXT NOT NULL,
     status TEXT NOT NULL, channel TEXT NOT NULL,
     customer_name TEXT NOT NULL, customer_email TEXT NOT NULL, customer_phone TEXT, country TEXT,
     lines TEXT NOT NULL, subtotal_cents INTEGER NOT NULL, discount_cents INTEGER NOT NULL DEFAULT 0,
     total_cents INTEGER NOT NULL, coupon TEXT, note TEXT, admin_note TEXT,
     delivered_at TEXT, review_token TEXT, delivery TEXT, account TEXT)`,
  `CREATE INDEX IF NOT EXISTS orders_email ON orders (customer_email)`,
  `CREATE INDEX IF NOT EXISTS orders_created ON orders (created_at)`,
  `CREATE TABLE IF NOT EXISTS reviews (
     id INTEGER PRIMARY KEY AUTOINCREMENT, created_at TEXT NOT NULL, product_slug TEXT NOT NULL,
     order_id TEXT NOT NULL, name TEXT NOT NULL, country TEXT, rating INTEGER NOT NULL,
     body TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'pending', reply TEXT)`,
  `CREATE UNIQUE INDEX IF NOT EXISTS reviews_order_product ON reviews (order_id, product_slug)`,
  `CREATE TABLE IF NOT EXISTS requests (
     id INTEGER PRIMARY KEY AUTOINCREMENT, created_at TEXT NOT NULL, kind TEXT NOT NULL,
     product TEXT NOT NULL, product_slug TEXT, contact TEXT NOT NULL, country TEXT, note TEXT,
     status TEXT NOT NULL DEFAULT 'open')`,
  `CREATE TABLE IF NOT EXISTS coupons (
     code TEXT PRIMARY KEY, kind TEXT NOT NULL, value INTEGER NOT NULL, active INTEGER NOT NULL DEFAULT 1,
     min_cents INTEGER NOT NULL DEFAULT 0, max_uses INTEGER, uses INTEGER NOT NULL DEFAULT 0,
     expires_at TEXT, note TEXT, created_at TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS login_attempts (ip TEXT NOT NULL, at INTEGER NOT NULL)`,
  // v2: rate limits for public forms (orders, tracking, reviews, requests).
  `CREATE TABLE IF NOT EXISTS hits (bucket TEXT NOT NULL, at INTEGER NOT NULL)`,
  `CREATE INDEX IF NOT EXISTS hits_bucket ON hits (bucket, at)`,
  `CREATE INDEX IF NOT EXISTS reviews_product ON reviews (product_slug, status)`,
  // v3: reseller API — accounts with a prepaid balance, a ledger, stable numeric service IDs
  // and numeric order IDs (the format reseller panels expect).
  `CREATE TABLE IF NOT EXISTS resellers (
     id INTEGER PRIMARY KEY AUTOINCREMENT, created_at TEXT NOT NULL, name TEXT NOT NULL, contact TEXT NOT NULL,
     note TEXT, discount_pct INTEGER NOT NULL DEFAULT 0, balance_cents INTEGER NOT NULL DEFAULT 0,
     active INTEGER NOT NULL DEFAULT 1, key_hash TEXT NOT NULL UNIQUE, key_prefix TEXT NOT NULL, last_used_at TEXT)`,
  `CREATE TABLE IF NOT EXISTS reseller_ledger (
     id INTEGER PRIMARY KEY AUTOINCREMENT, reseller_id INTEGER NOT NULL, created_at TEXT NOT NULL,
     amount_cents INTEGER NOT NULL, balance_after_cents INTEGER NOT NULL, kind TEXT NOT NULL, order_id TEXT, note TEXT)`,
  `CREATE INDEX IF NOT EXISTS ledger_reseller ON reseller_ledger (reseller_id, id)`,
  `CREATE TABLE IF NOT EXISTS service_numbers (num INTEGER PRIMARY KEY, product_id TEXT NOT NULL, plan_id TEXT NOT NULL, UNIQUE (product_id, plan_id))`,
  `CREATE TABLE IF NOT EXISTS api_orders (
     num INTEGER PRIMARY KEY, order_id TEXT NOT NULL UNIQUE, reseller_id INTEGER NOT NULL, service_num INTEGER NOT NULL,
     link TEXT NOT NULL, quantity INTEGER NOT NULL, charge_cents INTEGER NOT NULL, refunded INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL)`,
  `CREATE INDEX IF NOT EXISTS api_orders_reseller ON api_orders (reseller_id, num)`,
  // v4: optional customer accounts (passwordless email-code sign-in). Ordering never needs one.
  `CREATE TABLE IF NOT EXISTS customers (id INTEGER PRIMARY KEY AUTOINCREMENT, email TEXT NOT NULL UNIQUE, created_at TEXT NOT NULL, last_login_at TEXT)`,
  `CREATE TABLE IF NOT EXISTS login_codes (email TEXT PRIMARY KEY, code_hash TEXT NOT NULL, expires_at INTEGER NOT NULL, attempts INTEGER NOT NULL DEFAULT 0)`,
  `CREATE TABLE IF NOT EXISTS customer_sessions (token_hash TEXT PRIMARY KEY, customer_id INTEGER NOT NULL, expires_at INTEGER NOT NULL)`,
  `CREATE INDEX IF NOT EXISTS customer_sessions_customer ON customer_sessions (customer_id)`,
  // A customer account that owns a reseller API account (one each way).
  `CREATE TABLE IF NOT EXISTS reseller_owners (customer_id INTEGER PRIMARY KEY, reseller_id INTEGER NOT NULL UNIQUE)`,
  // Website orders paid from an account balance (refunded to the balance at most once).
  `CREATE TABLE IF NOT EXISTS wallet_payments (order_id TEXT PRIMARY KEY, reseller_id INTEGER NOT NULL, amount_cents INTEGER NOT NULL, refunded INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL)`,
  `CREATE INDEX IF NOT EXISTS wallet_payments_reseller ON wallet_payments (reseller_id)`,
  // v5: automatic crypto payments (NOWPayments). `ref` is the id sent to the provider: an order id
  // for checkout, or a TU-… id for a balance top-up. `settled` flips once, so a payment is applied once.
  `CREATE TABLE IF NOT EXISTS crypto_payments (
     ref TEXT PRIMARY KEY, kind TEXT NOT NULL, order_id TEXT, reseller_id INTEGER, amount_cents INTEGER NOT NULL,
     invoice_id TEXT, invoice_url TEXT, payment_id TEXT, status TEXT NOT NULL DEFAULT 'created', pay_currency TEXT,
     paid_amount TEXT, settled INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL, updated_at TEXT NOT NULL)`,
  `CREATE INDEX IF NOT EXISTS crypto_payments_order ON crypto_payments (order_id)`,
  // v8: customers' sign-in details for "set up on my account" orders, sealed (AES-256-GCM) before
  // storage and deleted once the order is closed or after 7 days. See lib/credentials.ts.
  `CREATE TABLE IF NOT EXISTS order_credentials (order_id TEXT PRIMARY KEY, sealed TEXT NOT NULL, created_at TEXT NOT NULL, viewed_at TEXT)`,
  // v13: the login of a "new ready account", sealed the same way, shown to the customer on their order.
  `CREATE TABLE IF NOT EXISTS order_logins (order_id TEXT PRIMARY KEY, sealed TEXT NOT NULL, created_at TEXT NOT NULL, seen_at TEXT)`,
  // v13: old addresses of renamed categories and policies (products use `redirects`).
  `CREATE TABLE IF NOT EXISTS page_redirects (section TEXT NOT NULL, from_slug TEXT NOT NULL, to_slug TEXT NOT NULL, created_at TEXT NOT NULL, PRIMARY KEY (section, from_slug))`,
];

const upgrades: Record<number, InStatement[]> = {
  // New tables are created by TABLES above; list ALTER TABLE steps here. Fresh databases get
  // the columns from the CREATE TABLE statements and skip these.
  3: ["ALTER TABLE orders ADD COLUMN delivery TEXT"],
  // v6: the owner's hero products (YouTube Premium, Spotify Premium, Prime Video) come first and are
  // highlighted. Only sets a rank where none was chosen yet; change or clear it in the admin.
  6: ["youtube-premium", "spotify-premium", "prime-video"].map(
    (slug, i) => `UPDATE products SET data = json_set(data, '$.heroRank', ${i + 1}) WHERE slug = '${slug}' AND json_extract(data, '$.heroRank') IS NULL`,
  ),
  // v7: the store now only sells plans set up on the customer's own account (or a new ready
  // account) by the team — no activation links, codes, keys or gift cards. Rewrites the copy that
  // described links/codes, hides the gift cards, and adds the order's "set up on" column.
  7: [
    "ALTER TABLE orders ADD COLUMN account TEXT",
    {
      sql: "UPDATE products SET data = json_set(data, '$.delivery', json(?), '$.steps', json(?), '$.warranty', ?)",
      args: [JSON.stringify(SETUP_DELIVERY), JSON.stringify(SETUP_STEPS), SETUP_WARRANTY],
    },
    ...Object.entries(ACCOUNT_SETUP_COPY).map(([slug, c]) => ({
      sql: "UPDATE products SET data = json_set(data, '$.description', json(?), '$.requirements', json(?), '$.faqs', json(?), '$.related', json(?)) WHERE slug = ?",
      args: [JSON.stringify(c.description), JSON.stringify(c.requirements), JSON.stringify(c.faqs), JSON.stringify(c.related), slug],
    })),
    {
      sql: `UPDATE products SET active = 0 WHERE slug IN (${RETIRED_PRODUCTS.map(() => "?").join(", ")})`,
      args: RETIRED_PRODUCTS,
    },
    ...Object.entries(CATEGORY_SETUP_COPY).map(([slug, c]) => ({
      sql: "UPDATE categories SET data = json_patch(data, ?) WHERE slug = ?",
      args: [JSON.stringify(c), slug],
    })),
    {
      sql: "UPDATE settings SET value = json_set(value, '$.homeFaqs', json(?), '$.safetyPoints', json(?)) WHERE key = 'content'",
      args: [JSON.stringify(homeFaqs), JSON.stringify(safetyPoints)],
    },
    ...seedPolicies.map((p) => ({ sql: "UPDATE policies SET data = ? WHERE slug = ?", args: [JSON.stringify(p), p.slug] })),
    {
      sql: "UPDATE settings SET value = json_set(value, '$.about', replace(json_extract(value, '$.about'), ?, ?)) WHERE key = 'site' AND json_extract(value, '$.about') IS NOT NULL",
      args: [OLD_ABOUT_PARAGRAPH, NEW_ABOUT_PARAGRAPH],
    },
  ],
  // v8: customers now give their sign-in (encrypted) at checkout instead of in chat. The new table
  // comes from TABLES above; this brings the steps, FAQ, safety and policy wording in line.
  8: [
    { sql: "UPDATE products SET data = json_set(data, '$.steps', json(?)) WHERE json_extract(data, '$.delivery.method') = 'account_setup'", args: [JSON.stringify(SETUP_STEPS)] },
    {
      sql: "UPDATE settings SET value = json_set(value, '$.homeFaqs', json(?), '$.safetyPoints', json(?)) WHERE key = 'content'",
      args: [JSON.stringify(homeFaqs), JSON.stringify(safetyPoints)],
    },
    ...seedPolicies.map((p) => ({ sql: "UPDATE policies SET data = ? WHERE slug = ?", args: [JSON.stringify(p), p.slug] })),
  ],
  // v9 and v10: every plan priced from the provider's official India price plus a markup by length
  // (see catalog/india-pricing.ts). Each plan is matched by id at its seed position, so a plan
  // the admin moved or removed is left alone.
  9: indiaPriceUpdates(),
  // v10: prices rounded up to .49 / .99, and the services in india-products.ts added after the
  // existing ones (a slug that already exists is left as it is).
  10: [
    ...indiaPriceUpdates(),
    ...indiaProducts.map((np, i) => {
      const p = seedProducts.find((x) => x.slug === np.slug)!;
      return {
        sql: "INSERT OR IGNORE INTO products (id, slug, category, position, active, data, updated_at) VALUES (?, ?, ?, ?, 1, ?, ?)",
        args: [p.id, p.slug, p.category, 100 + i, JSON.stringify(p), new Date().toISOString()],
      };
    }),
  ],
  // v11: the store is now SureSubs (suresubs.com). Renames only values still set to the old
  // Northkey defaults, so anything already changed in the admin is left alone. Existing NK-…
  // order numbers keep working; new orders are numbered SS-….
  11: [
    `UPDATE settings SET value = json_set(value, '$.name', 'SureSubs') WHERE key = 'site' AND json_extract(value, '$.name') = 'Northkey'`,
    `UPDATE settings SET value = json_set(value, '$.legalEntity', replace(json_extract(value, '$.legalEntity'), 'Northkey', 'SureSubs')) WHERE key = 'site' AND json_extract(value, '$.legalEntity') LIKE 'Northkey%'`,
    `UPDATE settings SET value = json_set(value, '$.orderPrefix', 'SS') WHERE key = 'site' AND json_extract(value, '$.orderPrefix') = 'NK'`,
    {
      sql: `UPDATE settings SET value = json_set(value, '$.tagline', ?) WHERE key = 'site' AND json_extract(value, '$.tagline') = ?`,
      args: [site.tagline, "Premium subscriptions at fair prices, delivered anywhere."],
    },
  ],
  // v12: the store's WhatsApp support number, only where none has been set in the admin.
  12: [
    {
      sql: `UPDATE settings SET value = json_set(value, '$.contact.whatsapp', ?) WHERE key = 'site' AND coalesce(json_extract(value, '$.contact.whatsapp'), '') = ''`,
      args: [site.contact.whatsapp],
    },
  ],
  // v14: the store's real support email, only where the sample address is still in place.
  14: [
    {
      sql: `UPDATE settings SET value = json_set(value, '$.contact.email', ?) WHERE key = 'site' AND json_extract(value, '$.contact.email') LIKE '%@example.com'`,
      args: [site.contact.email],
    },
  ],
  // v15: the payment methods checkout really takes, and the promised 6 hours instead of "in minutes".
  // Each only where the old default is still in place.
  15: [
    {
      sql: `UPDATE settings SET value = json_set(value, '$.paymentMethods', json(?)) WHERE key = 'site' AND json_extract(value, '$.paymentMethods') = json('["UPI","Visa","Mastercard","PayPal"]')`,
      args: [JSON.stringify(defaultSettings.paymentMethods)],
    },
    {
      sql: `UPDATE settings SET value = json_set(value, '$.home.heroSubtitle', ?) WHERE key = 'site' AND json_extract(value, '$.home.heroSubtitle') = ?`,
      args: [defaultSettings.home.heroSubtitle, defaultSettings.home.heroSubtitle.replace("delivery within 6 hours.", "delivery in minutes.")],
    },
    {
      sql: `UPDATE settings SET value = json_set(value, '$.home.seoDescription', ?) WHERE key = 'site' AND json_extract(value, '$.home.seoDescription') = ?`,
      args: [defaultSettings.home.seoDescription, defaultSettings.home.seoDescription.replace("delivered within 6 hours.", "delivered in minutes.")],
    },
  ],
};

/** Sets each seed plan's India-based price, matching the plan by id at its seed position. */
function indiaPriceUpdates(): InStatement[] {
  return seedProducts.flatMap((p) =>
    p.plans.flatMap((plan, i) => {
      const cents = indiaPriceCents(plan.id, plan.months);
      return cents === undefined
        ? []
        : [{ sql: `UPDATE products SET data = json_set(data, '$.plans[${i}].priceCents', ?) WHERE slug = ? AND json_extract(data, '$.plans[${i}].id') = ?`, args: [cents, p.slug, plan.id] }];
    }),
  );
}

async function currentVersion(c: Client): Promise<number> {
  try {
    const row = (await c.execute("SELECT value FROM meta WHERE key = 'schema_version'")).rows[0];
    return row ? Number(row.value) : 0;
  } catch {
    return 0; // no meta table yet
  }
}

export async function migrate(c: Client): Promise<void> {
  // Fast path with no writes: many build workers open the same file at once.
  if ((await currentVersion(c)) === SCHEMA_VERSION) return;
  await c.batch(TABLES, "write");
  const row = (await c.execute("SELECT value FROM meta WHERE key = 'schema_version'")).rows[0];
  let version = row ? Number(row.value) : 0;

  if (version === 0) {
    await seed(c);
    version = SCHEMA_VERSION;
  }
  while (version < SCHEMA_VERSION) {
    version += 1;
    const steps = upgrades[version] ?? [];
    if (steps.length) await c.batch(steps, "write");
  }
  await c.execute({ sql: "INSERT INTO meta (key, value) VALUES ('schema_version', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value", args: [String(version)] });
}

/** First run only: copies the sample catalog, content and default settings into the database. */
async function seed(c: Client): Promise<void> {
  const now = new Date().toISOString();
  const already = (await c.execute("SELECT COUNT(*) AS n FROM products")).rows[0];
  if (Number(already?.n ?? 0) > 0) return;

  await c.batch(
    [
      { sql: "INSERT OR IGNORE INTO settings (key, value, updated_at) VALUES ('site', ?, ?)", args: [JSON.stringify(defaultSettings), now] },
      { sql: "INSERT OR IGNORE INTO settings (key, value, updated_at) VALUES ('content', ?, ?)", args: [JSON.stringify({ homeFaqs, safetyPoints }), now] },
      ...seedCategories.map((cat, i) => ({ sql: "INSERT OR IGNORE INTO categories (slug, position, data) VALUES (?, ?, ?)", args: [cat.slug, i, JSON.stringify(cat)] })),
      ...seedProducts.map((p, i) => ({
        sql: "INSERT OR IGNORE INTO products (id, slug, category, position, active, data, updated_at) VALUES (?, ?, ?, ?, 1, ?, ?)",
        args: [p.id, p.slug, p.category, i, JSON.stringify(p), now],
      })),
      ...seedPolicies.map((p, i) => ({ sql: "INSERT OR IGNORE INTO policies (slug, position, data) VALUES (?, ?, ?)", args: [p.slug, i, JSON.stringify(p)] })),
      ...Object.entries(productSlugRedirects).map(([from, to]) => ({ sql: "INSERT OR IGNORE INTO redirects (from_slug, to_slug, created_at) VALUES (?, ?, ?)", args: [from, to, now] })),
    ],
    "write",
  );
}
