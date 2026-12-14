import type { Metadata, Viewport } from "next";
import { Sarabun } from "next/font/google";
import "./globals.css";
import { ThemeScript } from "./theme-script";
import { asset } from "@/lib/base-path";

const sarabun = Sarabun({
  variable: "--font-sarabun",
  subsets: ["thai", "latin"],
  weight: ["400", "500", "600", "700", "800"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "ระบบฐานข้อมูลและการเตือนภัยแผ่นดินไหว · กรมชลประทาน",
  description:
    "ระบบฐานข้อมูลและการเตือนภัยแผ่นดินไหว สำหรับงานด้านความปลอดภัยเขื่อน กรมชลประทาน",
  icons: { icon: asset("/rid-logo.png") },
};

export const viewport: Viewport = {
  themeColor: "#04121f",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="th" className={sarabun.variable} data-theme="light" suppressHydrationWarning>
      <head>
        <ThemeScript />
      </head>
      <body>{children}</body>
    </html>
  );
}
