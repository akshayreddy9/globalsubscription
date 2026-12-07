import type { MetadataRoute } from "next";
import { site } from "@/config/site";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/api/", "/admin", "/cart", "/track-order", "/review"] }],
    sitemap: new URL("/sitemap.xml", site.url).toString(),
  };
}
