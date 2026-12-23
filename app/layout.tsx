import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";

import "./globals.css";
import PenyediaLiniServer from "@/components/PenyediaLiniServer";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Pembukuan | Dashboard Keuangan",
  description: "Pembukuan multi lini bisnis.",
};

// Daftar lini dibaca dari database pada tiap permintaan.
export const dynamic = "force-dynamic";

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="id"
      data-scroll-behavior="smooth"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full bg-canvas text-ink" suppressHydrationWarning><PenyediaLiniServer>{children}</PenyediaLiniServer></body>
    </html>
  );
}
