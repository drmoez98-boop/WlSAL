import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "وِصال | WISAL",
    short_name: "وِصال",
    description: "وِصال — شبكة عربية تجمع العملاء بالتجار ومقدمي الخدمات.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#f5f4ef",
    theme_color: "#f5f4ef",
    lang: "ar",
    dir: "rtl",
    categories: ["shopping", "food", "business"],
    icons: [
      { src: "/brand/wisal-icon-180.png", sizes: "180x180", type: "image/png", purpose: "any" },
      { src: "/brand/wisal-icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/brand/wisal-icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
      { src: "/brand/wisal-mark.svg", sizes: "any", type: "image/svg+xml", purpose: "any" },
    ],
  };
}
