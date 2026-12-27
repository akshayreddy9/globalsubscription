import { describe, expect, it } from "vitest";
import { centsToDecimal, formatEstimate, formatUsd } from "./money";

describe("money", () => {
  it("formats USD and drops .00 on whole amounts", () => {
    expect(formatUsd(1299)).toBe("$12.99");
    expect(formatUsd(2500)).toBe("$25");
  });

  it("returns exact USD when the display currency is USD", () => {
    expect(formatEstimate(1299, "USD")).toBe("$12.99");
  });

  it("converts estimates and rounds large amounts to whole units", () => {
    expect(formatEstimate(1000, "INR", "en-IN", 84.5)).toBe("₹845");
    expect(formatEstimate(1000, "GBP", "en-GB", 0.79)).toBe("£7.90");
  });

  it("produces exact decimal strings for structured data", () => {
    expect(centsToDecimal(1569)).toBe("15.69");
    expect(centsToDecimal(5)).toBe("0.05");
    expect(centsToDecimal(29)).toBe("0.29");
  });
});
