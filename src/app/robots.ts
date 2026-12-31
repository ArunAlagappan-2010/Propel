import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/site-url";

// Private pages aren't listed here: this file is public. They need a log-in,
// and tell search engines themselves not to list them.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: "/api/" },
    sitemap: `${siteUrl()}/sitemap.xml`,
  };
}
