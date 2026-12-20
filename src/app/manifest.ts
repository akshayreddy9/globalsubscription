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
    background_color: "#0b3b2c",
    theme_color: "#0b3b2c",
    icons: [
      { src: "/android-chrome-192x192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/android-chrome-512x512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/maskable-icon-512x512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
