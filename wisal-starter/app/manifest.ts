import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "وِصال | WISAL",
    short_name: "وِصال",
    description: "وِصال — سوق وخدمات تجمع العملاء بالتجار ومقدمي الخدمات.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    display_override: ["standalone", "minimal-ui"],
    background_color: "#f5f4ef",
    theme_color: "#183b36",
    lang: "ar",
    dir: "rtl",
    categories: ["shopping", "food", "business"],
    icons: [
      { src: "/wisal-icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" },
      { src: "/wisal-icon.svg", sizes: "any", type: "image/svg+xml", purpose: "maskable" }
    ]
  };
}
