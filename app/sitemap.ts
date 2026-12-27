import type { MetadataRoute } from "next";
import { getDemoTrip } from "@/lib/data/trip";
import { buildHub } from "@/lib/public/build";

export default function sitemap(): MetadataRoute.Sitemap {
  const base = process.env.NEXT_PUBLIC_SITE_URL || "https://travel.mmiinngg.com";
  const hub = buildHub(getDemoTrip());
  const now = new Date();
  return [
    { url: `${base}/`, lastModified: now, changeFrequency: "weekly", priority: 1 },
    { url: `${base}/blog`, lastModified: now, changeFrequency: "daily", priority: 0.7 },
    { url: `${base}/privacy`, lastModified: now, changeFrequency: "yearly", priority: 0.3 },
    { url: `${base}/terms`, lastModified: now, changeFrequency: "yearly", priority: 0.3 },
    { url: `${base}/${hub.country.slug}`, lastModified: now, changeFrequency: "weekly", priority: 0.6 },
    { url: `${base}/${hub.country.slug}/${hub.city.slug}`, lastModified: now, changeFrequency: "weekly", priority: 0.7 },
    { url: `${base}${hub.basePath}`, lastModified: now, changeFrequency: "weekly", priority: 0.9 },
    ...hub.toc.map((t) => ({ url: `${base}${t.href}`, lastModified: now, changeFrequency: "monthly" as const, priority: 0.7 })),
  ];
}
