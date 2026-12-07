import { site } from "@/config/site";
import { OG_SIZE, renderOg } from "@/lib/og";

export const size = OG_SIZE;
export const contentType = "image/png";
export const alt = `${site.name} — premium subscriptions on your own account`;

/** Default share image for every page without its own (home, shop, help…). */
export default function Image() {
  return renderOg({
    eyebrow: "One store · every country",
    title: "Premium subscriptions. Fair prices.",
    subtitle: "YouTube Premium, Spotify, Netflix, AI tools and more — activated on your own account.",
    from: "#2a3a0a",
    to: "#08090d",
    ink: "#f3f4f8",
  });
}
