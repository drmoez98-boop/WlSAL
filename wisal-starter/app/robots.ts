import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: ["/", "/how", "/supplier", "/nearby"],
      disallow: ["/admin", "/account", "/api/"],
    },
    sitemap: "https://wisal-marketplace.vercel.app/sitemap.xml",
    host: "https://wisal-marketplace.vercel.app",
  };
}
