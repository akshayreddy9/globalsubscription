import { brandGlyphs } from "./brand-glyphs";

export type BrandGlyph = { title: string; path: string };

/** Which logo goes with a brand name (as typed in the admin). Unknown brands get a monogram instead. */
const MATCHERS: [RegExp, keyof typeof brandGlyphs][] = [
  [/youtube\s*music/i, "youtubemusic"],
  [/apple\s*music/i, "applemusic"],
  [/youtube/i, "youtube"],
  [/netflix/i, "netflix"],
  [/spotify/i, "spotify"],
  [/\b(apple|itunes)\b/i, "apple"],
  [/gemini|google\s*ai/i, "gemini"],
  [/perplexity/i, "perplexity"],
  [/duolingo/i, "duolingo"],
  [/nord\s*vpn/i, "nordvpn"],
  [/bitdefender/i, "bitdefender"],
];

export function brandGlyph(brand: string): BrandGlyph | undefined {
  const hit = MATCHERS.find(([re]) => re.test(brand));
  return hit ? brandGlyphs[hit[1]] : undefined;
}

function luminance(hex: string): number {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return 0;
  const n = parseInt(m[1], 16);
  const lin = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * lin((n >> 16) & 255) + 0.7152 * lin((n >> 8) & 255) + 0.0722 * lin(n & 255);
}

function contrast(a: string, b: string): number {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}

/**
 * The poster's text/logo colour. Keeps the chosen ink when it reads well against both ends of the
 * gradient; otherwise picks white or near-black, whichever reads better (the logo sits over both).
 */
export function readableInk(art: { from: string; to: string; ink: string }): string {
  const worst = (c: string) => Math.min(contrast(c, art.from), contrast(c, art.to));
  if (worst(art.ink) >= 3) return art.ink;
  return [art.ink, "#ffffff", "#0b0b0f"].reduce((best, c) => (worst(c) > worst(best) ? c : best));
}

/** "Prime Video" → "PV", "Microsoft 365" → "365": a short mark for brands without a logo. */
export function brandMonogram(brand: string): string {
  const words = brand.trim().split(/\s+/).filter(Boolean);
  // A short number reads best on its own ("Microsoft 365" → "365").
  const num = words.find((w) => /^\d{1,3}$/.test(w));
  if (num && words.length > 1) return num;
  const mark = words.map((w) => (/^\d+$/.test(w) ? w : w[0].toUpperCase())).join("");
  return mark.slice(0, 4) || "?";
}
