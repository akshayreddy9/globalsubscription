/* Instant-search matching, shared by the header search box and its tests. */

export interface SearchItem {
  kind: "product" | "category";
  href: string;
  title: string;
  /** Brand and category names, used for matching and shown as context. */
  meta: string;
  priceCents?: number;
  inStock?: boolean;
  hue?: string;
  ink?: string;
}

const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

/** Scores how well an item matches every word of the query; 0 means no match. */
function score(item: SearchItem, words: string[]): number {
  const title = norm(item.title);
  const hay = `${title} ${norm(item.meta)}`;
  let total = 0;
  for (const w of words) {
    if (title.startsWith(w)) total += 6;
    else if (title.split(" ").some((t) => t.startsWith(w))) total += 4;
    else if (hay.split(" ").some((t) => t.startsWith(w))) total += 2;
    else if (hay.includes(w)) total += 1;
    else return 0;
  }
  return total + (item.kind === "product" && item.inStock ? 0.5 : 0);
}

export function search(items: SearchItem[], query: string, limit = 7): SearchItem[] {
  const words = norm(query).split(" ").filter(Boolean);
  if (!words.length) return [];
  return items
    .map((item) => ({ item, s: score(item, words) }))
    .filter((x) => x.s > 0)
    .sort((a, b) => b.s - a.s || a.item.title.localeCompare(b.item.title))
    .slice(0, limit)
    .map((x) => x.item);
}
