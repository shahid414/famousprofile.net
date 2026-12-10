import { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

export default function robots(): MetadataRoute.Robots {
  const baseUrl = SITE_URL;
  return {
    rules: [
      {
        userAgent: "*",
        allow: [
          "/",
          "/people",
          "/people/*",
          "/category/*",
          "/countries/*",
          "/about",
          "/contact",
          "/editorial-policy",
          "/attribution-policy",
          "/privacy-policy",
          "/disclaimer",
        ],
        disallow: [
          "/api/*",
          "/search",
          "/search/*",
          "/wiki-search",
          "/wiki-search/*",
        ],
      },
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
  };
}
