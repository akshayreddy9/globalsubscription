import { describe, expect, it } from "vitest";
import { brandGlyph, brandMonogram, readableInk } from "./brand-logo";

describe("brandGlyph", () => {
  it("finds a logo for every seeded brand that has one", () => {
    for (const b of ["YouTube", "Netflix", "Spotify", "Apple", "Google AI", "Perplexity", "Duolingo", "NordVPN", "Bitdefender"]) {
      expect(brandGlyph(b), b).toBeDefined();
    }
  });

  it("matches names as typed in the admin", () => {
    expect(brandGlyph("youtube premium")?.title).toBe("YouTube");
    expect(brandGlyph("Google Gemini")?.title).toBe("Google Gemini");
    expect(brandGlyph("Nord VPN")?.title).toBe("NordVPN");
  });

  it("returns nothing for brands without a logo", () => {
    expect(brandGlyph("Microsoft 365")).toBeUndefined();
    expect(brandGlyph("Prime Video")).toBeUndefined();
    expect(brandGlyph("Pineapple")).toBeUndefined();
  });
});

describe("readableInk", () => {
  it("keeps ink that already reads well", () => {
    expect(readableInk({ from: "#e50914", to: "#220405", ink: "#ffffff" })).toBe("#ffffff");
    expect(readableInk({ from: "#f5f5f7", to: "#9a9aa3", ink: "#111114" })).toBe("#111114");
  });

  it("swaps ink that disappears into the gradient", () => {
    expect(readableInk({ from: "#1ed760", to: "#0a3b1d", ink: "#04140a" })).toBe("#ffffff");
  });
});

describe("brandMonogram", () => {
  it("builds short marks", () => {
    expect(brandMonogram("Prime Video")).toBe("PV");
    expect(brandMonogram("Microsoft 365")).toBe("365");
    expect(brandMonogram("canva")).toBe("C");
    expect(brandMonogram("  ")).toBe("?");
  });
});
