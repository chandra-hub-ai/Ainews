import type { MetadataRoute } from "next";
import { indexingEnabled } from "@/lib/seo";
export default function robots(): MetadataRoute.Robots {
  if (!indexingEnabled()) return { rules: { userAgent: "*", disallow: "/" } };
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: [
        "/admin",
        "/api/",
        "/newsletter/manage",
        "/newsletter/confirm",
        "/go/",
      ],
    },
    sitemap: (process.env.APP_URL || "http://localhost:3000") + "/sitemap.xml",
  };
}
