import { describe, expect, it } from "vitest";
import { bestSaving, cheapestPlan, filterAndSort, getProduct, isAvailableIn, listProducts, officialPriceCents, perMonthCents, savingPercent } from ".";
import { categories, products } from "./seed";

describe("catalog data integrity", () => {
  const unique = (xs: string[]) => new Set(xs).size === xs.length;

  it("has unique product ids, slugs and plan ids", () => {
    expect(unique(products.map((p) => p.id))).toBe(true);
    expect(unique(products.map((p) => p.slug))).toBe(true);
    expect(unique(products.flatMap((p) => p.plans.map((pl) => pl.id)))).toBe(true);
  });

  it("references only existing categories and related products", () => {
    const cats = new Set(categories.map((c) => c.slug));
    const slugs = new Set(products.map((p) => p.slug));
    for (const p of products) {
      expect(cats.has(p.category)).toBe(true);
      p.related.forEach((r) => expect(slugs.has(r)).toBe(true));
    }
  });

  it("has at least one plan per product and stores prices as positive integer cents", () => {
    for (const p of products) {
      expect(p.plans.length).toBeGreaterThan(0);
      for (const pl of p.plans) {
        expect(Number.isInteger(pl.priceCents)).toBe(true);
        expect(pl.priceCents).toBeGreaterThan(0);
      }
    }
  });

  it("prices longer plans higher than shorter ones (no flat pricing across durations)", () => {
    for (const p of products) {
      const timed = p.plans.filter((pl) => pl.months).sort((a, b) => a.months! - b.months!);
      for (let i = 1; i < timed.length; i++) expect(timed[i].priceCents).toBeGreaterThan(timed[i - 1].priceCents);
    }
  });

  it("never asks for a password: no delivery copy mentions entering one", () => {
    for (const p of products) {
      const text = [...p.requirements, ...p.steps].join(" ").toLowerCase();
      expect(text).not.toMatch(/(enter|send|share|give).{0,20}password/);
    }
  });
});

describe("pricing helpers", () => {
  it("computes per-month price and savings against the official price", async () => {
    const yt = (await getProduct("youtube-premium"))!;
    const twelve = yt.plans.find((p) => p.months === 12)!;
    expect(perMonthCents(twelve)).toBe(192);
    expect(savingPercent(yt, twelve)).toBe(86);
  });

  it("claims no saving without an official price", async () => {
    const nord = (await getProduct("nordvpn"))!;
    expect(savingPercent(nord, nord.plans[0])).toBeUndefined();
    expect(bestSaving(nord)).toBeUndefined();
  });

  it("uses the cheapest in-stock plan for 'from' prices", async () => {
    const yt = (await getProduct("youtube-premium"))!;
    expect(cheapestPlan(yt).id).toBe("ytp-1");
  });

  it("shows the official price only when there's a real saving", async () => {
    const yt = (await getProduct("youtube-premium"))!;
    const plan = cheapestPlan(yt);
    expect(officialPriceCents(yt, plan)).toBe(yt.officialMonthlyCents! * plan.months!);
    expect(officialPriceCents({ ...yt, officialMonthlyCents: plan.priceCents }, plan)).toBeUndefined();
  });

  it("sells only plans set up on the customer's account — no gift cards, links or codes", async () => {
    const all = await listProducts();
    expect(all.some((p) => p.slug.includes("gift-card"))).toBe(false);
    expect(all.every((p) => p.delivery.method === "account_setup")).toBe(true);
  });
});

describe("availability", () => {
  it("handles worldwide, except and only lists", () => {
    expect(isAvailableIn({ kind: "worldwide" }, "IN")).toBe(true);
    expect(isAvailableIn({ kind: "except", countries: ["CN"] }, "CN")).toBe(false);
    expect(isAvailableIn({ kind: "except", countries: ["CN"] }, "IN")).toBe(true);
    expect(isAvailableIn({ kind: "only", countries: ["US"] }, "IN")).toBe(false);
  });
});

describe("filterAndSort", () => {
  it("filters by category, popular and stock", async () => {
    const all = await listProducts();
    expect(filterAndSort(all, { category: "ai-tools" }).map((p) => p.slug).sort()).toEqual(["chatgpt-go", "google-ai-pro", "perplexity-pro"]);
    expect(filterAndSort(all, { popular: true }).every((p) => p.heroRank || p.featured)).toBe(true);
    expect(filterAndSort(all, { inStockOnly: true }).length).toBe(all.length);
  });

  it("sorts by price and by biggest saving", async () => {
    const all = await listProducts();
    const asc = filterAndSort(all, { sort: "price-asc" }).map((p) => cheapestPlan(p).priceCents);
    expect(asc).toEqual([...asc].sort((a, b) => a - b));
    const savings = filterAndSort(all, { sort: "saving" }).map((p) => bestSaving(p) ?? 0);
    expect(savings).toEqual([...savings].sort((a, b) => b - a));
  });

  it("puts hero products first, in their rank order", async () => {
    const all = await listProducts();
    expect(filterAndSort(all).slice(0, 3).map((p) => p.slug)).toEqual(["youtube-premium", "spotify-premium", "prime-video"]);
    // Explicit sorts are left alone.
    const asc = filterAndSort(all, { sort: "price-asc" }).map((p) => cheapestPlan(p).priceCents);
    expect(asc).toEqual([...asc].sort((a, b) => a - b));
  });

  it("matches every search term case-insensitively", async () => {
    const all = await listProducts();
    expect(filterAndSort(all, { query: "MICROSOFT family" }).map((p) => p.slug)).toEqual(["microsoft-365-family"]);
    expect(filterAndSort(all, { query: "nonexistent" })).toEqual([]);
    expect(filterAndSort(all, { query: "spotfy" }).map((p) => p.slug)).toEqual(["spotify-premium"]);
  });
});
