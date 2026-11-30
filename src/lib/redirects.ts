/**
 * Old product slugs → current slug. Add an entry whenever a product slug changes so existing
 * links and rankings carry over with a 308. Moves to an admin-managed table once a database exists.
 */
export const productSlugRedirects: Record<string, string> = {
  "youtube-premium-music": "youtube-premium",
  "office-365-personal": "microsoft-365-personal",
};
