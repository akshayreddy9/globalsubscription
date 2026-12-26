import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createClient } from "@libsql/client";
import { expect, it } from "vitest";
import { site } from "@/config/site";
import { defaultSettings } from "@/lib/settings/schema";
import { migrate } from "./schema";

it("v12 fills in the WhatsApp number only when none is set", async () => {
  const dir = mkdtempSync(join(tmpdir(), "schema-"));
  const c = createClient({ url: `file:${join(dir, "t.db")}` });
  const upgradeFrom11 = async (contact: object) => {
    await c.execute({ sql: "INSERT INTO settings (key, value, updated_at) VALUES ('site', ?, 'x') ON CONFLICT(key) DO UPDATE SET value = excluded.value", args: [JSON.stringify({ name: "Mine", contact })] });
    await c.execute("UPDATE meta SET value = '11' WHERE key = 'schema_version'");
    await migrate(c);
    return JSON.parse(String((await c.execute("SELECT value FROM settings WHERE key = 'site'")).rows[0].value));
  };
  try {
    await migrate(c);
    expect(await upgradeFrom11({ email: "a@b.co", whatsapp: "" })).toEqual({ name: "Mine", contact: { email: "a@b.co", whatsapp: site.contact.whatsapp } });
    expect(await upgradeFrom11({ email: "a@b.co" })).toMatchObject({ contact: { whatsapp: site.contact.whatsapp } });
    expect(await upgradeFrom11({ email: "a@b.co", whatsapp: "15550100000" })).toMatchObject({ contact: { whatsapp: "15550100000" } });
  } finally {
    c.close();
    try {
      rmSync(dir, { recursive: true, force: true });
    } catch {
      /* Windows can keep the file locked for a moment */
    }
  }
});

it("v13 adds the new tables to an existing store without touching its orders", async () => {
  const dir = mkdtempSync(join(tmpdir(), "schema-"));
  const c = createClient({ url: `file:${join(dir, "t.db")}` });
  try {
    await migrate(c);
    await c.execute("DROP TABLE order_logins");
    await c.execute("DROP TABLE page_redirects");
    await c.execute("INSERT INTO orders (id, created_at, updated_at, status, channel, customer_name, customer_email, lines, subtotal_cents, total_cents) VALUES ('K-1', 'x', 'x', 'paid', 'email', 'A', 'a@b.co', '[]', 100, 100)");
    await c.execute("UPDATE meta SET value = '12' WHERE key = 'schema_version'");
    await migrate(c);
    expect((await c.execute("SELECT COUNT(*) AS n FROM order_logins")).rows[0].n).toBe(0);
    expect((await c.execute("SELECT COUNT(*) AS n FROM page_redirects")).rows[0].n).toBe(0);
    expect((await c.execute("SELECT status FROM orders WHERE id = 'K-1'")).rows[0].status).toBe("paid");
  } finally {
    c.close();
    try {
      rmSync(dir, { recursive: true, force: true });
    } catch {
      /* Windows can keep the file locked for a moment */
    }
  }
});

it("v14 replaces only the sample support email", async () => {
  const dir = mkdtempSync(join(tmpdir(), "schema-"));
  const c = createClient({ url: `file:${join(dir, "t.db")}` });
  const upgradeFrom13 = async (email: string) => {
    await c.execute({ sql: "INSERT INTO settings (key, value, updated_at) VALUES ('site', ?, 'x') ON CONFLICT(key) DO UPDATE SET value = excluded.value", args: [JSON.stringify({ name: "Mine", contact: { email, whatsapp: "15550100000" } })] });
    await c.execute("UPDATE meta SET value = '13' WHERE key = 'schema_version'");
    await migrate(c);
    return JSON.parse(String((await c.execute("SELECT value FROM settings WHERE key = 'site'")).rows[0].value));
  };
  try {
    await migrate(c);
    expect(await upgradeFrom13("support@example.com")).toEqual({ name: "Mine", contact: { email: site.contact.email, whatsapp: "15550100000" } });
    expect(site.contact.email).toBe("support@suresubs.com");
    expect(await upgradeFrom13("owner@shop.co")).toMatchObject({ contact: { email: "owner@shop.co" } });
  } finally {
    c.close();
    try {
      rmSync(dir, { recursive: true, force: true });
    } catch {
      /* Windows can keep the file locked for a moment */
    }
  }
});

it("v15 corrects the payment methods and delivery wording only where they are still the old defaults", async () => {
  const dir = mkdtempSync(join(tmpdir(), "schema-"));
  const c = createClient({ url: `file:${join(dir, "t.db")}` });
  const upgradeFrom14 = async (value: unknown) => {
    await c.execute({ sql: "UPDATE settings SET value = ? WHERE key = 'site'", args: [JSON.stringify(value)] });
    await c.execute("UPDATE meta SET value = '14' WHERE key = 'schema_version'");
    await migrate(c);
    return JSON.parse(String((await c.execute("SELECT value FROM settings WHERE key = 'site'")).rows[0].value));
  };
  // Written out in full: these are the exact texts the live store was saved with.
  const heroSubtitle = "YouTube Premium, Spotify, Google AI Pro, Microsoft 365 and more — activated on your own account, with prices shown in your currency and delivery in minutes.";
  const seoDescription = "YouTube Premium, Spotify, Netflix, Google AI Pro, Microsoft 365 and more — activated on your own account, priced in your currency, delivered in minutes.";
  try {
    await migrate(c);
    const fixed = await upgradeFrom14({ name: "Mine", paymentMethods: ["UPI", "Visa", "Mastercard", "PayPal"], home: { heroTitle: "Hi", heroSubtitle, seoDescription } });
    expect(fixed).toEqual({ name: "Mine", paymentMethods: defaultSettings.paymentMethods, home: { heroTitle: "Hi", heroSubtitle: defaultSettings.home.heroSubtitle, seoDescription: defaultSettings.home.seoDescription } });
    expect(JSON.stringify(fixed)).not.toMatch(/minutes|PayPal/);
    const own = { name: "Mine", paymentMethods: ["Visa"], home: { heroSubtitle: "Mine", seoDescription: "Mine too" } };
    expect(await upgradeFrom14(own)).toEqual(own);
  } finally {
    c.close();
    try {
      rmSync(dir, { recursive: true, force: true });
    } catch {
      /* Windows can keep the file locked for a moment */
    }
  }
});
