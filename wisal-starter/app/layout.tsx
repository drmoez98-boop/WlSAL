import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "وِصال WISAL | شبكة خدمات متعددة", template: "%s | وِصال WISAL" },
  description: "وِصال شبكة رقمية سعودية قيد البناء تربط العملاء بالتجار والموردين والمطاعم والمقاهي ومقدمي الخدمات.",
  metadataBase: new URL("https://wisal-marketplace.vercel.app"),
  openGraph: { title: "وِصال WISAL", description: "شبكة خدمات متعددة تجمع العملاء بالشركاء", locale: "ar_SA", type: "website" },
  robots: { index: true, follow: true },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="ar" dir="rtl"><body>{children}</body></html>;
}
