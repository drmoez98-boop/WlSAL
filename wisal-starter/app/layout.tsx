import type { Metadata, Viewport } from "next";
import "./globals.css";
import PwaRegister from "./PwaRegister";

export const metadata: Metadata = {
  title: { default: "وِصال WISAL | سوقك العربي الشامل", template: "%s | وِصال WISAL" },
  description: "شبكة وِصال تربط العملاء بالتجار والموردين ومقدمي الخدمات عبر واجهة عربية موحدة. المطاعم والوجبات، والسوق الإلكتروني، والبقالة والاحتياجات اليومية.",
  metadataBase: new URL("https://wisal-marketplace.vercel.app"),
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, statusBarStyle: "default", title: "وِصال" },
  icons: {
    icon: "/brand/wisal-icon-512.png",
    apple: "/brand/wisal-icon-180.png",
  },
  openGraph: {
    title: "وِصال WISAL | سوقك العربي الشامل",
    description: "كل ما تحتاجه، في مكان واحد. اكتشف المطاعم والوجبات والسوق الإلكتروني والبقالة والاحتياجات اليومية.",
    locale: "ar_SA",
    type: "website",
  },
  robots: { index: true, follow: true },
};

export const viewport: Viewport = {
  themeColor: "#f5f4ef",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="ar" dir="rtl"><body><PwaRegister />{children}</body></html>;
}
