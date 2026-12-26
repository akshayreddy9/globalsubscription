import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createClient } from "@libsql/client";
import { expect, it } from "vitest";
import { site } from "@/config/site";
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
