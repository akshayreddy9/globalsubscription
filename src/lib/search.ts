/* Search matching, shared by the header search box and the shop page. */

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
  /** Plan ids still sold (products only). */
  plans?: string[];
}

export const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

/** Letters to change to get from one word to the other; two swapped neighbours count as one. */
function distance(a: string, b: string): number {
  let before: number[] = [];
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) {
      row[j] = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) row[j] = Math.min(row[j], before[j - 2] + 1);
    }
    before = prev;
    prev = row;
  }
  return prev[b.length];
}

/**
 * Whether every query word is close to some word of `text`, for searches that found nothing
 * exactly: one typo from 4 letters, two from 7. Unfinished words count too ("spotfi").
 */
export function closeMatch(text: string, query: string): boolean {
  const hay = norm(text).split(" ");
  const words = norm(query).split(" ").filter(Boolean);
  return words.every((w) => {
    const allowed = w.length >= 7 ? 2 : w.length >= 4 ? 1 : 0;
    return hay.some((t) => t.startsWith(w) || (allowed > 0 && t.length >= 4 && (distance(w, t) <= allowed || (t.length > w.length && distance(w, t.slice(0, w.length)) <= allowed))));
  });
}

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
  const exact = items.map((item) => ({ item, s: score(item, words) })).filter((x) => x.s > 0);
  const found = exact.length ? exact : items.filter((item) => closeMatch(`${item.title} ${item.meta}`, query)).map((item) => ({ item, s: item.kind === "product" ? 1 : 0 }));
  return found
    .sort((a, b) => b.s - a.s || a.item.title.localeCompare(b.item.title))
    .slice(0, limit)
    .map((x) => x.item);
}
