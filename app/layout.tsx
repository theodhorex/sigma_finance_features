import type { Metadata } from "next";
import { Suspense } from "react";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import AppShell from "./components/AppShell";
import SidebarNav from "./components/SidebarNav";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "SIGMA Ichibot",
  description: "Sistem Informasi Managerial & Administrasi Ichibot",
};

// Terapkan tema tersimpan sebelum hidrasi agar tidak berkedip.
const themeScript = `try{if(localStorage.getItem("theme")==="light")document.documentElement.classList.add("light")}catch(e){}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="id"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} antialiased`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>
        <AppShell
          nav={
            <Suspense fallback={<p className="px-4 text-sm text-muted">Memuat…</p>}>
              <SidebarNav />
            </Suspense>
          }
        >
          {children}
        </AppShell>
      </body>
    </html>
  );
}
