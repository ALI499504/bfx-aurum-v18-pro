import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "2002191205 — JustMarkets-Demo — [XAUUSD.m,M15] — BFX AURUM",
  description: "بوت تداول الذهب XAUUSD وفق دليل هندسة الهيكل الفني: 15 استراتيجية (A-O)، محرك هيكل سوقي، باك تيست على شموع MT5 الحقيقية",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ar" dir="rtl" className="dark" suppressHydrationWarning>
      <body className="antialiased bg-[#1e1e28] text-[#d6d6e0]" style={{ fontFamily: "'Segoe UI', Tahoma, Arial, sans-serif" }}>
        {children}
      </body>
    </html>
  );
}
