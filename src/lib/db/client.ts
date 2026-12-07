import { createClient, type Client, type InValue } from "@libsql/client";
import { mkdirSync } from "node:fs";

/*
 * Database connection (libSQL / SQLite).
 *  - Local development: a file at data/store.db, created automatically. Nothing to install.
 *  - Production: set DATABASE_URL (and DATABASE_AUTH_TOKEN) to a hosted libSQL database
 *    such as Turso, so data survives redeploys and serverless instances.
 * Tables are created, and the first-run data seeded, on first use.
 */

const DEFAULT_URL = "file:data/store.db";

/** DATABASE_URL, or the names Vercel's Turso integration sets (TURSO_DATABASE_URL / TURSO_AUTH_TOKEN). */
const dbUrl = () => process.env.DATABASE_URL || process.env.TURSO_DATABASE_URL || DEFAULT_URL;
const dbToken = () => process.env.DATABASE_AUTH_TOKEN || process.env.TURSO_AUTH_TOKEN || undefined;

let client: Client | null = null;
let ready: Promise<void> | null = null;

function connect(): Client {
  if (client) return client;
  const url = dbUrl();
  if (url.startsWith("file:")) {
    const path = url.slice("file:".length);
    const dir = path.includes("/") ? path.slice(0, path.lastIndexOf("/")) : "";
    if (dir) mkdirSync(dir, { recursive: true });
  }
  client = createClient({ url, authToken: dbToken() });
  return client;
}

const isFile = () => dbUrl().startsWith("file:");

/** Returns a connected client with the schema in place and first-run data seeded. */
export async function db(): Promise<Client> {
  const c = connect();
  ready ??= (async () => {
    const { migrate } = await import("./schema");
    if (isFile()) {
      // Wait for other processes (build workers, a dev server) instead of failing with SQLITE_BUSY.
      await c.execute("PRAGMA busy_timeout = 10000");
      await c.execute("PRAGMA journal_mode = WAL").catch(() => {});
    }
    for (let attempt = 0; ; attempt++) {
      try {
        await migrate(c);
        return;
      } catch (err) {
        if (attempt >= 4 || !String((err as { code?: string }).code ?? err).includes("BUSY")) throw err;
        await new Promise((r) => setTimeout(r, 200 * (attempt + 1)));
      }
    }
  })().catch((err) => {
    ready = null; // retry on the next call instead of caching the failure
    throw err;
  });
  await ready;
  return c;
}

export type Row = Record<string, unknown>;

export async function all<T = Row>(sql: string, args: InValue[] = []): Promise<T[]> {
  const res = await (await db()).execute({ sql, args });
  return res.rows as unknown as T[];
}

export async function one<T = Row>(sql: string, args: InValue[] = []): Promise<T | undefined> {
  return (await all<T>(sql, args))[0];
}

export async function run(sql: string, args: InValue[] = []): Promise<{ changes: number; lastId: string | undefined }> {
  const res = await (await db()).execute({ sql, args });
  return { changes: res.rowsAffected, lastId: res.lastInsertRowid?.toString() };
}

/** Runs statements atomically. */
export async function batch(statements: { sql: string; args?: InValue[] }[]): Promise<void> {
  await (await db()).batch(
    statements.map((s) => ({ sql: s.sql, args: s.args ?? [] })),
    "write",
  );
}

/** Test helper: point the module at a fresh database. */
export function __resetForTests(url = ":memory:") {
  process.env.DATABASE_URL = url;
  client = null;
  ready = null;
}
