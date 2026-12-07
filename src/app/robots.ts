import type { MetadataRoute } from "next";
import { site } from "@/config/site";

export default function robots(): MetadataRoute.Robots {
  return {
    // "/review$" and "/review?" block only the private review-link page; a bare "/review"
    // would also block the public /reviews page, because robots rules match by prefix.
    rules: [{ userAgent: "*", allow: "/", disallow: ["/api/", "/admin", "/cart", "/account", "/track-order", "/review$", "/review?"] }],
    sitemap: new URL("/sitemap.xml", site.url).toString(),
  };
}
