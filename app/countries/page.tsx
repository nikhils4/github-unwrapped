import type { Metadata } from "next";
import RaceBoard from "@/components/Race";
import { snapshot } from "@/lib/server/pulse";

/* The country race: which country has opened the most stories, this week and all time. */
export const revalidate = 60;

const title = "The country race · GitHub Unwrapped";
const description = "Which country opens the most GitHub Unwrapped stories? A live table, reset every Monday. Open your story to score for yours.";

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: "/countries" },
  openGraph: { title, description, url: "/countries", siteName: "GitHub Unwrapped", type: "website" },
  twitter: { card: "summary_large_image", title, description },
};

export default async function Page() {
  const now = await snapshot().catch(() => null);
  // Only what the table needs: the dots on the globe stay on the home page.
  const initial = now ? { count: now.count, countries: now.countries, week: now.week, weekEnds: now.weekEnds, champ: now.champ } : null;
  return <RaceBoard initial={initial} />;
}
