import type { MetadataRoute } from "next";
export default function sitemap(): MetadataRoute.Sitemap { const base="https://wisal-marketplace.vercel.app"; return ["/","/about","/partners","/contact","/how","/marketplace","/restaurants","/grocery","/cafes","/privacy","/terms"].map((path)=>({url:base+path,lastModified:new Date(),changeFrequency:"weekly",priority:path==="/" ? 1 : 0.7})); }
