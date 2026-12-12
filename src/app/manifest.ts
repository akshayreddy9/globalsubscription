import type { MetadataRoute } from "next";
import { getSettings } from "@/lib/data";

/** Web app manifest, so the store can be added to a phone's home screen. */
export default async function manifest(): Promise<MetadataRoute.Manifest> {
  const s = await getSettings();
  return {
    name: s.name,
    short_name: s.name,
    description: s.tagline,
    start_url: "/",
    display: "standalone",
    background_color: "#08090d",
    theme_color: "#08090d",
    icons: [{ src: "/logo.png", sizes: "512x512", type: "image/png", purpose: "any" }],
  };
}
