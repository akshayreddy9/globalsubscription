import { describe, expect, it } from "vitest";
import { assignPlanIds, productSchema, slugify, toProduct } from "@/lib/catalog/schema";
import { products } from "@/lib/catalog/seed";
import { readProductById, readProducts, readRedirects, writeProduct } from "@/lib/db/repo";
import { createSessionToken, verifySessionToken } from "./session";

const base = { ...products[0], badge: undefined, seoTitle: undefined, seoDescription: undefined, active: true };

describe("product validation", () => {
  it("accepts every seed product", () => {
    for (const p of products) expect(productSchema.safeParse({ ...p, active: true }).success).toBe(true);
  });
  it("rejects longer plans that cost the same or less", () => {
    const plans = [
      { id: "a", label: "1 month", months: 1, priceCents: 500, inStock: true },
      { id: "b", label: "3 months", months: 3, priceCents: 500, inStock: true },
    ];
    const r = productSchema.safeParse({ ...base, plans });
    expect(r.success).toBe(false);
    expect(JSON.stringify(r.error?.issues)).toContain("must cost more");
  });
  it("rejects bad slugs and colours", () => {
    expect(productSchema.safeParse({ ...base, slug: "Bad Slug" }).success).toBe(false);
    expect(productSchema.safeParse({ ...base, art: { ...base.art, from: "red" } }).success).toBe(false);
  });
});

describe("helpers", () => {
  it("slugifies names", () => {
    expect(slugify("Spotify Premium — Family!")).toBe("spotify-premium-family");
    expect(slugify("Café Plüs")).toBe("cafe-plus");
  });
  it("keeps existing plan ids and makes unique new ones", () => {
    expect(assignPlanIds("google-ai-pro", [{ id: "keep", label: "x" }, { label: "1 month", months: 1 }, { label: "1 month b", months: 1 }])).toEqual(["keep", "gap-1", "gap-1-2"]);
  });
  it("drops empty optional fields and self-links", () => {
    const parsed = productSchema.parse({ ...base, related: [base.slug, "spotify-premium"] });
    const { product } = toProduct(parsed, base.id);
    expect(product.related).toEqual(["spotify-premium"]);
    expect(product).not.toHaveProperty("badge");
  });
});

describe("admin session", () => {
  it("signs and verifies tokens, and rejects expired or tampered ones", async () => {
    process.env.ADMIN_SESSION_SECRET = "x".repeat(40);
    const t = await createSessionToken();
    expect(await verifySessionToken(t)).toBe(true);
    expect(await verifySessionToken(t, Date.now() + 13 * 3600_000)).toBe(false);
    expect(await verifySessionToken(t.slice(0, -2) + "aa")).toBe(false);
    expect(await verifySessionToken(undefined)).toBe(false);
  });
});

describe("renaming a product", () => {
  it("redirects the old URL and never chains redirects", async () => {
    const row = (await readProducts()).find((r) => r.product.slug === "spotify-premium")!;
    await writeProduct({ ...row.product, slug: "spotify-premium-plan" }, true);
    await writeProduct({ ...row.product, slug: "spotify-premium-2" }, true);
    const redirects = await readRedirects();
    expect(redirects["spotify-premium"]).toBe("spotify-premium-2");
    expect(redirects["spotify-premium-plan"]).toBe("spotify-premium-2");
    // Taking the original slug back removes its redirect.
    await writeProduct({ ...row.product, slug: "spotify-premium" }, true);
    expect((await readRedirects())["spotify-premium"]).toBeUndefined();
    expect((await readProductById(row.product.id))?.product.slug).toBe("spotify-premium");
  });
});
