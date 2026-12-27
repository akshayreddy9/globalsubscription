/** Cache tags. Admin actions expire these after a write so the store shows changes at once. */
export const TAGS = {
  catalog: "catalog",
  settings: "settings",
  rates: "rates",
  content: "content",
  redirects: "redirects",
  reviews: "reviews",
  orders: "orders",
} as const;
