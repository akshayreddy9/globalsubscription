import { describe, expect, it } from "vitest";
import { INDIA_OFFICIAL_INR, INR_PER_USD, indiaMarkup, indiaPriceCents } from "./india-pricing";
import { products } from "./seed";

describe("India-based pricing", () => {
  it("uses the markup for each plan length", () => {
    expect([1, 3, 6, 12, 24].map(indiaMarkup)).toEqual([0.5, 0.4, 0.35, 0.3, 0.3]);
  });

  it("prices every plan on sale at its official India price plus the markup", () => {
    for (const p of products) {
      for (const plan of p.plans) {
        const official = INDIA_OFFICIAL_INR[plan.id];
        expect(official, plan.id).toBeDefined();
        const inr = (plan.priceCents / 100) * INR_PER_USD;
        expect(inr / official.inr - 1, plan.id).toBeCloseTo(indiaMarkup(plan.months!), 2);
      }
    }
  });

  it("turns ₹1,490 a year into ₹1,937 (+30%) in USD cents", () => {
    expect(indiaPriceCents("ytp-12", 12)).toBe(Math.round((1937 * 100) / INR_PER_USD));
  });

  it("lists the prices", () => {
    const rows = products.flatMap((p) =>
      p.plans.map(
        (pl) =>
          `${pl.id.padEnd(9)} ₹${String(INDIA_OFFICIAL_INR[pl.id].inr).padStart(6)} +${Math.round(indiaMarkup(pl.months!) * 100)}% → $${(pl.priceCents / 100).toFixed(2)} (₹${Math.round((pl.priceCents * INR_PER_USD) / 100)})`,
      ),
    );
    expect(rows.length).toBeGreaterThan(0);
    console.log(rows.join("\n"));
  });
});
