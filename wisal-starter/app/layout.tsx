import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "وِصال WISAL | سوقك العربي الشامل", template: "%s | وِصال WISAL" },
  description: "شبكة وِصال تربط العملاء بالتجار والموردين ومقدمي الخدمات عبر واجهة عربية موحدة. المطاعم والوجبات، والسوق الإلكتروني، والبقالة والاحتياجات اليومية.",
  metadataBase: new URL("https://wisal-marketplace.vercel.app"),
  openGraph: {
    title: "وِصال WISAL | سوقك العربي الشامل",
    description: "كل ما تحتاجه، في مكان واحد. اكتشف المطاعم والوجبات والسوق الإلكتروني والبقالة والاحتياجات اليومية.",
    locale: "ar_SA",
    type: "website",
  },
  robots: { index: true, follow: true },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="ar" dir="rtl"><body>{children}</body></html>;
}
