import type { Metadata } from "next";
import "./globals.css";
import PwaRegister from "./PwaRegister";

export const metadata: Metadata = {
  metadataBase: new URL("https://wisal-marketplace.vercel.app"),
  alternates: { canonical: "/" },
  title: "WISAL | International Multi-Vendor Marketplace",
  description: "WISAL is an international multi-vendor e-commerce marketplace building a network of suppliers and business partners across Arab and global markets.",
  applicationName: "WISAL",
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, statusBarStyle: "default", title: "وِصال" },
  icons: { icon: "/wisal-icon.svg", apple: "/wisal-icon.svg" },
  keywords: ["WISAL", "international marketplace", "multi-vendor", "Arab markets", "global suppliers", "e-commerce"],
  openGraph: {
    title: "WISAL | Connecting Markets",
    description: "An international multi-vendor marketplace connecting suppliers, business partners, and customers across markets.",
    siteName: "WISAL",
    type: "website",
    url: "https://wisal-marketplace.vercel.app",
  },
};

export const viewport = { themeColor: "#183b36", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="ar" dir="rtl"><body><PwaRegister />{children}</body></html>;
}
