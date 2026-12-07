import { Suspense } from "react";
import type { Metadata, Viewport } from "next";
import {
  Cormorant_Garamond,
  Hanken_Grotesk,
  IBM_Plex_Mono,
  Inter,
  JetBrains_Mono,
  Space_Grotesk,
} from "next/font/google";
import { SiteFooter, SiteHeader } from "@/components/organisms";
import { AuthNav } from "./_components/AuthNav";
import "./globals.css";

// Self-hosted at build time by next/font (no runtime request to Google).

// Site UI: a high-contrast Garamond for headings (italic for accent words), a compact
// grotesque for dense specs on a phone, and a technical mono for numbers.
const display = Cormorant_Garamond({
  variable: "--font-cormorant",
  subsets: ["latin"],
  style: ["normal", "italic"],
});
const body = Hanken_Grotesk({ variable: "--font-hanken", subsets: ["latin"] });
const mono = IBM_Plex_Mono({
  variable: "--font-plex-mono",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
});

// Designer fonts: customers set their artwork in these, and the print engine ships
// the same TTFs (assets/fonts). Not preloaded — only the editor needs them.
const designInter = Inter({ variable: "--font-inter", subsets: ["latin"], preload: false });
const designSpace = Space_Grotesk({
  variable: "--font-space-grotesk",
  subsets: ["latin"],
  preload: false,
});
const designMono = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
  subsets: ["latin"],
  preload: false,
});

const fontVariables = [display, body, mono, designInter, designSpace, designMono]
  .map((f) => f.variable)
  .join(" ");

export const metadata: Metadata = {
  title: {
    default: "Digital Heroes — Custom print, made properly",
    template: "%s · Digital Heroes",
  },
  description:
    "Labels, race numbers, MTB boards, stamps, trophies and laser-cut work. Configure, design, proof and order online.",
};

export const viewport: Viewport = {
  themeColor: "#f5f1e8",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${fontVariables} h-full antialiased`}>
      <body className="flex min-h-full flex-col">
        <a
          href="#main"
          className="sr-only z-50 rounded-control bg-ink px-4 py-2 text-paper focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
        >
          Skip to content
        </a>
        <SiteHeader
          actions={
            // Session-dependent: streams in; the rest of the header stays static.
            <Suspense fallback={<div className="h-9 w-40" />}>
              <AuthNav />
            </Suspense>
          }
        />
        <div id="main" className="flex flex-1 flex-col">
          {children}
        </div>
        <SiteFooter />
      </body>
    </html>
  );
}
