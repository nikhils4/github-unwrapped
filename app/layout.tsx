import Telemetry from "@/components/Telemetry";
import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import { AUTHOR, AUTHOR_URL, SITE_URL } from "@/lib/site";

const display = Bricolage_Grotesque({ subsets: ["latin"], weight: ["400", "600", "800"], variable: "--font-display" });
const mono = JetBrains_Mono({ subsets: ["latin"], weight: ["400", "600"], variable: "--font-mono" });

const title = "GitHub Unwrapped: Your GitHub Wrapped as an Animated Story";
const description =
  "A free GitHub Wrapped for any profile. Type a username and watch the year in code: contributions, streaks, stars, languages and a coder name of your own to share. No login.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title,
  description,
  keywords: ["GitHub Unwrapped", "GitHub Wrapped", "GitHub Wrapped 2026", "year in code", "GitHub stats", "GitHub year in review", "git wrapped"],
  authors: [{ name: AUTHOR, url: AUTHOR_URL }],
  alternates: { canonical: "/" },
  openGraph: { title, description, url: "/", siteName: "GitHub Unwrapped", type: "website" },
  twitter: { card: "summary_large_image", title, description },
};

export const viewport: Viewport = { themeColor: "#0b0b0f", viewportFit: "cover" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${mono.variable}`}>
      <body>
        {children}
        <Telemetry />
      </body>
    </html>
  );
}
