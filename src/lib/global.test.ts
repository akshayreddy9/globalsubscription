import { describe, expect, it } from "vitest";
import { currencyForCountry, guessCountry } from "@/config/countries";
import { getProduct } from "@/lib/catalog";
import { currentShift, zonedTimeToInstant } from "./hours";
import { buildOrderMessage, cartTotalCents } from "./order-message";
import { resolveRoute as resolve, type RouteIndex } from "./routing";
import { absoluteUrl, productLd } from "./seo";
import { buildSitemap } from "./sitemap";
import { getCategory } from "./catalog";
import { categories, products } from "./catalog/seed";
import { policies } from "./content";
import { productSlugRedirects } from "./redirects";

const index: RouteIndex = {
  products: new Set(products.map((p) => p.slug)),
  categories: new Set(categories.map((c) => c.slug)),
  policies: new Set(policies.map((p) => p.slug)),
  redirects: productSlugRedirects,
  pageRedirects: { category: { "old-music": categories[0].slug, gone: "no-such-category" }, policies: { "old-refunds": policies[0].slug } },
};
const resolveRoute = (path: string) => resolve(path, index);

describe("country & currency detection", () => {
  it("trusts the device time zone over an en-US browser language", () => {
    expect(guessCountry(["en-US", "en"], "Asia/Kolkata")).toBe("IN");
  });
  it("falls back to the language region, then to null", () => {
    expect(guessCountry(["en-GB"], "Pacific/Fiji")).toBe("GB");
    expect(guessCountry(["en"], "Pacific/Fiji")).toBeNull();
  });
  it("maps countries to display currencies, USD when unlisted", () => {
    expect(currencyForCountry("DE")).toBe("EUR");
    expect(currencyForCountry("IN")).toBe("INR");
    expect(currencyForCountry("KE")).toBe("USD");
  });
});

describe("support hours", () => {
  const hours = { timeZone: "Asia/Kolkata", open: "09:00", close: "23:59" };
  it("converts a wall-clock time in a zone to the right instant", () => {
    expect(zonedTimeToInstant(2026, 11, 17, "09:00", "Asia/Kolkata").toISOString()).toBe("2026-11-17T03:30:00.000Z");
  });
  it("knows when the team is open", () => {
    expect(currentShift(new Date("2026-11-17T06:00:00Z"), hours).isOpen).toBe(true);
    expect(currentShift(new Date("2026-11-17T20:00:00Z"), hours).isOpen).toBe(false);
  });
});

describe("order message", () => {
  const lines = [
    { product: { slug: "youtube-premium", title: "YouTube Premium" }, plan: { id: "ytp-12", label: "12 months", priceCents: 4499, inStock: true }, qty: 2 },
  ];
  it("totals in integer cents", () => {
    expect(cartTotalCents(lines)).toBe(8998);
  });
  it("includes plan ids for server-side re-pricing and the customer's details", () => {
    const msg = buildOrderMessage(lines, { name: "Asha", email: "asha@example.com", country: "India" }, "₹7,603");
    expect(msg).toContain("[ytp-12]");
    expect(msg).toContain("Total: $89.98 USD (≈ ₹7,603)");
    expect(msg).toContain("Country: India");
    expect(msg).not.toMatch(/password/i);
  });
});

describe("routing", () => {
  it("accepts real dynamic pages and static ones", () => {
    for (const p of ["/", "/shop", "/category/music", "/product/spotify-premium", "/policies/refunds"]) expect(resolveRoute(p)).toEqual({ kind: "ok" });
  });
  it("404s unknown slugs and deep paths", () => {
    for (const p of ["/category/nope", "/product/nope", "/policies/nope", "/product/spotify-premium/extra", "/product"]) expect(resolveRoute(p)).toEqual({ kind: "not_found" });
  });
  it("sends renamed categories and policies to their new address, but only if it exists", () => {
    expect(resolveRoute("/category/old-music")).toEqual({ kind: "redirect", location: `/category/${categories[0].slug}` });
    expect(resolveRoute("/policies/old-refunds")).toEqual({ kind: "redirect", location: `/policies/${policies[0].slug}` });
    expect(resolveRoute("/category/gone")).toEqual({ kind: "not_found" });
    expect(resolveRoute("/category/constructor")).toEqual({ kind: "not_found" });
  });
  it("serves share images under existing pages only, following renames", () => {
    expect(resolveRoute("/product/spotify-premium/opengraph-image")).toEqual({ kind: "ok" });
    expect(resolveRoute("/product/spotify-premium/share-image")).toEqual({ kind: "ok" });
    expect(resolveRoute("/category/music/opengraph-image")).toEqual({ kind: "ok" });
    expect(resolveRoute("/product/nope/opengraph-image")).toEqual({ kind: "not_found" });
    expect(resolveRoute("/product/youtube-premium-music/opengraph-image")).toEqual({ kind: "redirect", location: "/product/youtube-premium/opengraph-image" });
  });
  it("redirects renamed slugs and trailing slashes", () => {
    expect(resolveRoute("/product/youtube-premium-music")).toEqual({ kind: "redirect", location: "/product/youtube-premium" });
    expect(resolveRoute("/shop/")).toEqual({ kind: "redirect", location: "/shop" });
  });
});

describe("SEO", () => {
  it("structured data reflects real prices and has no ratings", async () => {
    const yt = (await getProduct("youtube-premium"))!;
    const ld = productLd(yt, (await getCategory("streaming"))!, { name: "Test" }) as { offers: Record<string, unknown>; image?: string };
    expect(ld.offers).toMatchObject({ "@type": "AggregateOffer", priceCurrency: "USD", lowPrice: "2.99", highPrice: "22.99", offerCount: 4 });
    expect(ld).not.toHaveProperty("aggregateRating");
    expect(ld.image).toMatch(/\/product\/youtube-premium\/share-image$/);
    expect((ld.offers.offers as unknown[]).length).toBe(4);
  });

  it("sitemap lists products and categories but no cart, search or draft policies", async () => {
    const urls = (await buildSitemap()).map((e) => e.url);
    expect(urls).toContain(absoluteUrl("/product/youtube-premium"));
    expect(urls).toContain(absoluteUrl("/category/streaming"));
    expect(urls.some((u) => u.includes("/cart") || u.includes("?") || u.includes("/policies/"))).toBe(false);
    expect(new Set(urls).size).toBe(urls.length);
  });
});

describe("country names", () => {
  it("has a fixed name for every selectable country", async () => {
    const { COUNTRIES, countryName } = await import("@/config/countries");
    for (const c of COUNTRIES) expect(countryName(c)).not.toBe(c);
  });
});
