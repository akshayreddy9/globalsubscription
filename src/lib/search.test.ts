import { describe, expect, it } from "vitest";
import { search, type SearchItem } from "./search";

const items: SearchItem[] = [
  { kind: "product", href: "/product/spotify-premium", title: "Spotify Premium", meta: "Spotify · Music", priceCents: 499, inStock: true },
  { kind: "product", href: "/product/youtube-premium", title: "YouTube Premium", meta: "Google · Streaming", priceCents: 599, inStock: true },
  { kind: "product", href: "/product/microsoft-365", title: "Microsoft 365 Personal", meta: "Microsoft · Productivity", priceCents: 2999, inStock: false },
  { kind: "category", href: "/category/music", title: "Music", meta: "Ad-free listening" },
];

describe("instant search", () => {
  it("matches a prefix of the title first", () => {
    expect(search(items, "spo")[0].href).toBe("/product/spotify-premium");
  });
  it("requires every word to match", () => {
    expect(search(items, "premium you").map((r) => r.href)).toEqual(["/product/youtube-premium"]);
  });
  it("matches brand and category text", () => {
    const hrefs = search(items, "music").map((r) => r.href);
    expect(hrefs).toContain("/category/music");
    expect(hrefs).toContain("/product/spotify-premium");
  });
  it("ignores case, accents and punctuation", () => {
    expect(search(items, "  MÍCROSOFT-365 ")[0].href).toBe("/product/microsoft-365");
  });
  it("returns nothing for an empty or unmatched query", () => {
    expect(search(items, "   ")).toEqual([]);
    expect(search(items, "netflix")).toEqual([]);
  });
});
