import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "WISAL | International Multi-Vendor Marketplace",
  description: "WISAL is an international multi-vendor e-commerce marketplace building a network of suppliers and business partners across Arab and global markets.",
  applicationName: "WISAL",
  keywords: ["WISAL", "international marketplace", "multi-vendor", "Arab markets", "global suppliers", "e-commerce"],
  openGraph: {
    title: "WISAL | Connecting Markets",
    description: "An international multi-vendor marketplace connecting suppliers, business partners, and customers across markets.",
    siteName: "WISAL",
    type: "website",
  },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="ar" dir="rtl"><body>{children}</body></html>;
}
