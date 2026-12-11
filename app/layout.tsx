import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import { AUTHOR, AUTHOR_URL, SITE_URL } from "@/lib/site";

const display = Bricolage_Grotesque({ subsets: ["latin"], weight: ["400", "600", "800"], variable: "--font-display" });
const mono = JetBrains_Mono({ subsets: ["latin"], weight: ["400", "600"], variable: "--font-mono" });

const description = "Type any GitHub username. Get the story of their public code in animated cards. No login.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: "GitHub Unwrapped",
  description,
  authors: [{ name: AUTHOR, url: AUTHOR_URL }],
  openGraph: { title: "GitHub Unwrapped", description, url: SITE_URL, siteName: "GitHub Unwrapped", type: "website" },
  twitter: { card: "summary_large_image", title: "GitHub Unwrapped", description },
};

export const viewport: Viewport = { themeColor: "#0b0b0f", viewportFit: "cover" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${mono.variable}`}>
      <body>{children}</body>
    </html>
  );
}
