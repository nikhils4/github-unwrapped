import type { MetadataRoute } from "next";
import { FEATURED } from "@/lib/faq";
import { SITE_URL } from "@/lib/site";

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();
  return [
    { url: SITE_URL, lastModified: now, changeFrequency: "daily", priority: 1 },
    { url: `${SITE_URL}/countries`, lastModified: now, changeFrequency: "hourly", priority: 0.8 },
    { url: `${SITE_URL}/vs`, lastModified: now, changeFrequency: "weekly", priority: 0.6 },
    ...FEATURED.map(([login]) => ({ url: `${SITE_URL}/u/${login}`, lastModified: now, changeFrequency: "daily" as const, priority: 0.7 })),
  ];
}
