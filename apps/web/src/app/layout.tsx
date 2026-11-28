import { Suspense } from "react";
import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { AuthNav } from "./_components/AuthNav";
import { Inter, JetBrains_Mono, Space_Grotesk } from "next/font/google";
import "./globals.css";

// Self-hosted at build time by next/font (no runtime request to Google).
const display = Space_Grotesk({ variable: "--font-space-grotesk", subsets: ["latin"] });
const body = Inter({ variable: "--font-inter", subsets: ["latin"] });
const mono = JetBrains_Mono({ variable: "--font-jetbrains-mono", subsets: ["latin"] });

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
    <html
      lang="en"
      className={`${display.variable} ${body.variable} ${mono.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col">
        <header className="border-b border-line">
          <div className="mx-auto flex h-16 w-full max-w-5xl items-center justify-between px-5">
            <Link href="/" className="font-display text-lg font-bold tracking-tight">
              Digital Heroes
            </Link>
            {/* Session-dependent: streams in; the rest of the page stays static. */}
            <Suspense fallback={<div className="h-9 w-32" />}>
              <AuthNav />
            </Suspense>
          </div>
        </header>
        {children}
      </body>
    </html>
  );
}
