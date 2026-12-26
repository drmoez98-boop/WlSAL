import type { MetadataRoute } from "next";

const siteUrl = "https://wisal-marketplace.vercel.app";

export default function sitemap(): MetadataRoute.Sitemap {
  const routes = ["/", "/how", "/supplier", "/nearby"];
  return routes.map((route) => ({
    url: `${siteUrl}${route}`,
    lastModified: new Date(),
    changeFrequency: route === "/" ? "daily" : "weekly",
    priority: route === "/" ? 1 : route === "/supplier" ? 0.8 : 0.7,
  }));
}
