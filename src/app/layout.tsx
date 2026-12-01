import type { Metadata, Viewport } from "next";
import "./globals.css";
import { MobileNav } from "@/components/MobileNav";

export const metadata: Metadata = {
  title: "研词译境 · 考研英语语境背词",
  description:
    "专精考研英语翻译的个人向语境闭环背词工具：点词定靶、隔离速记、原文回译、FSRS 新境复现。",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "研词译境",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  themeColor: "#2563eb",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN">
      <body className="min-h-screen bg-slate-50 text-slate-900 antialiased">
        <div className="mx-auto min-h-screen max-w-xl bg-slate-50 pb-20">
          {children}
        </div>
        <MobileNav />
      </body>
    </html>
  );
}
