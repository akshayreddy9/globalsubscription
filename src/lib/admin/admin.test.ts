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

describe("orders & coupons", () => {
  it("prices from the catalog, caps quantities and rejects unknown or out-of-stock plans", async () => {
    const { priceCart } = await import("@/lib/orders/pricing");
    const yt = products.find((p) => p.slug === "youtube-premium")!;
    const r = priceCart([{ slug: "youtube-premium", planId: "ytp-12", qty: 4 }], products);
    expect(r.ok && r.lines[0].qty).toBe(1); // timed plans: one per order
    expect(r.ok && r.totalCents).toBe(yt.plans.find((p) => p.id === "ytp-12")!.priceCents);
    expect(priceCart([{ slug: "youtube-premium", planId: "fake", qty: 1 }], products).ok).toBe(false);
    const sold = products.map((p) => (p.slug === "youtube-premium" ? { ...p, plans: p.plans.map((pl) => ({ ...pl, inStock: false })) } : p));
    expect(priceCart([{ slug: "youtube-premium", planId: "ytp-12", qty: 1 }], sold).ok).toBe(false);
  });

  it("applies coupons with limits, minimums and expiry", async () => {
    const { applyCoupon, priceCart } = await import("@/lib/orders/pricing");
    const priced = priceCart([{ slug: "youtube-premium", planId: "ytp-12", qty: 1 }], products);
    if (!priced.ok) throw new Error("priced");
    const c = { code: "TEN", kind: "percent" as const, value: 10, active: true, minCents: 0, maxUses: null, uses: 0, expiresAt: null, note: null };
    const ok = applyCoupon(priced, c);
    expect(ok.ok && ok.discountCents).toBe(Math.round(priced.subtotalCents * 0.1));
    expect(applyCoupon(priced, { ...c, maxUses: 1, uses: 1 }).ok).toBe(false);
    expect(applyCoupon(priced, { ...c, minCents: priced.subtotalCents + 1 }).ok).toBe(false);
    expect(applyCoupon(priced, { ...c, expiresAt: "2020-01-01" }).ok).toBe(false);
    const fixed = applyCoupon(priced, { ...c, kind: "fixed", value: 999_999 });
    expect(fixed.ok && fixed.totalCents).toBe(0); // never below zero
  });

  it("makes readable order ids", async () => {
    const { makeOrderId } = await import("@/lib/orders/pricing");
    expect(makeOrderId("NK")).toMatch(/^NK-[2-9A-HJKMNP-Z]{5}$/);
  });

  it("saves orders, reserves coupon uses and issues a review link on delivery", async () => {
    const ops = await import("@/lib/db/ops");
    await ops.writeCoupon({ code: "ONCE", kind: "fixed", value: 100, active: true, minCents: 0, maxUses: 1, expiresAt: null, note: null });
    const base = { channel: "email", customerName: "Asha K", customerEmail: "Asha@Example.com", customerPhone: null, country: "India", lines: [], subtotalCents: 1000, discountCents: 100, totalCents: 900, coupon: "ONCE", note: null };
    expect(await ops.insertOrder({ ...base, id: "NK-AAAAA" })).toEqual({ ok: true });
    expect(await ops.insertOrder({ ...base, id: "NK-BBBBB" })).toEqual({ ok: false, reason: "coupon_used_up" });
    const saved = await ops.readOrder("NK-AAAAA");
    expect(saved?.customerEmail).toBe("asha@example.com");
    expect(saved?.reviewToken).toBeNull();
    const delivered = await ops.updateOrder("NK-AAAAA", { status: "delivered" });
    expect(delivered?.reviewToken).toMatch(/^[a-f0-9]{32}$/);
    expect((await ops.readOrderByReviewToken(delivered!.reviewToken!))?.id).toBe("NK-AAAAA");
    // Moving back to "paid" keeps the token but the link stops working until delivered again.
    await ops.updateOrder("NK-AAAAA", { status: "paid" });
    expect(await ops.readOrderByReviewToken(delivered!.reviewToken!)).toBeUndefined();
  });

  it("rate-limits by bucket", async () => {
    const { allow } = await import("@/lib/db/ops");
    for (let i = 0; i < 3; i++) expect(await allow("t:1", 3, 60_000)).toBe(true);
    expect(await allow("t:1", 3, 60_000)).toBe(false);
    expect(await allow("t:2", 3, 60_000)).toBe(true);
  });
});
