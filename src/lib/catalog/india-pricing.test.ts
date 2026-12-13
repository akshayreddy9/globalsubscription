import { describe, expect, it } from "vitest";
import { INDIA_OFFICIAL_INR, INR_PER_USD, indiaMarkup, indiaPriceCents, roundUpToNinetyNine } from "./india-pricing";
import { products } from "./seed";

describe("India-based pricing", () => {
  it("uses the markup for each plan length", () => {
    expect([1, 3, 6, 12, 24].map(indiaMarkup)).toEqual([0.5, 0.4, 0.35, 0.3, 0.3]);
  });

  it("rounds up to the next .49 or .99", () => {
    expect([282, 247, 249, 250, 2292, 30000, 7699].map(roundUpToNinetyNine)).toEqual([299, 249, 249, 299, 2299, 30049, 7699]);
  });

  it("prices every plan on sale at its official India price plus the markup, rounded up by under 50¢", () => {
    for (const p of products) {
      for (const plan of p.plans) {
        const official = INDIA_OFFICIAL_INR[plan.id];
        expect(official, plan.id).toBeDefined();
        const exactCents = (official.inr * (1 + indiaMarkup(plan.months!)) * 100) / INR_PER_USD;
        expect(plan.priceCents, plan.id).toBeGreaterThanOrEqual(exactCents);
        expect(plan.priceCents - exactCents, plan.id).toBeLessThan(50);
        expect([49, 99], plan.id).toContain(plan.priceCents % 100);
      }
    }
  });

  it("turns ₹1,490 a year into ₹1,937 (+30%) = $22.92, shown as $22.99", () => {
    expect(indiaPriceCents("ytp-12", 12)).toBe(2299);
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
