import { getSettings } from "@/lib/data";
import { OG_SIZE, renderOg } from "@/lib/og";

export const size = OG_SIZE;
export const contentType = "image/png";
export const alt = "Premium subscriptions on your own account";

/** Default share image for every page without its own (home, shop, help…). */
export default async function Image() {
  const s = await getSettings();
  return renderOg({
    storeName: s.name,
    eyebrow: "One store · every country",
    title: s.home.heroTitle,
    subtitle: "YouTube Premium, Spotify, Netflix, AI tools and more — activated on your own account.",
    from: "#2a3a0a",
    to: "#08090d",
    ink: "#f3f4f8",
  });
}
