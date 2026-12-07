import { describe, expect, it } from "vitest";
import robots from "./robots";

/** Mirrors how search engines read Disallow rules: prefix match, with "$" anchoring the end. */
function blocked(path: string): boolean {
  const rules = robots().rules;
  const list = (Array.isArray(rules) ? rules : [rules]).flatMap((r) => (Array.isArray(r.disallow) ? r.disallow : r.disallow ? [r.disallow] : []));
  return list.some((rule) => (rule.endsWith("$") ? path === rule.slice(0, -1) : path.startsWith(rule)));
}

describe("robots.txt", () => {
  it("keeps private pages out of search", () => {
    for (const p of ["/admin", "/admin/orders", "/cart", "/account", "/track-order", "/review", "/review?t=abc", "/api/x"]) expect(blocked(p), p).toBe(true);
  });
  it("leaves public pages crawlable, including /reviews", () => {
    for (const p of ["/", "/shop", "/reviews", "/product/youtube-premium", "/help"]) expect(blocked(p), p).toBe(false);
  });
});
