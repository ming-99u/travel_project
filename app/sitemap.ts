import type { MetadataRoute } from "next";
import { getDemoTrip } from "@/lib/data/trip";
import { buildHub } from "@/lib/public/build";
import { getD1 } from "@/lib/db";
import { listRecentPublished } from "@/lib/server/store";

/** 공개 글(D1 tp_posts)이 바뀌면 바로 반영되도록 요청 시 생성한다 (1시간 캐시) */
export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = process.env.NEXT_PUBLIC_SITE_URL || "https://travel.mmiinngg.com";
  const hub = buildHub(getDemoTrip());
  const now = new Date();

  // D1 공개 여행기 글 — 공개(published) 상태만, 최근 1,000편까지
  const db = await getD1();
  const publishedRows = db ? await listRecentPublished(db, 1000).catch(() => []) : [];
  const blogEntries: MetadataRoute.Sitemap = publishedRows.map(({ post, tripSlug }) => ({
    url: `${base}/blog/${encodeURIComponent(tripSlug)}/${encodeURIComponent(post.slug)}`,
    lastModified: post.updatedAt ? new Date(post.updatedAt) : new Date(post.publishedAt ?? Date.now()),
    changeFrequency: "monthly",
    priority: 0.6,
  }));

  return [
    { url: `${base}/`, lastModified: now, changeFrequency: "weekly", priority: 1 },
    { url: `${base}/blog`, lastModified: now, changeFrequency: "daily", priority: 0.7 },
    { url: `${base}/sample`, lastModified: now, changeFrequency: "weekly", priority: 0.8 },
    { url: `${base}/privacy`, lastModified: now, changeFrequency: "yearly", priority: 0.3 },
    { url: `${base}/terms`, lastModified: now, changeFrequency: "yearly", priority: 0.3 },
    { url: `${base}/${hub.country.slug}`, lastModified: now, changeFrequency: "weekly", priority: 0.6 },
    { url: `${base}/${hub.country.slug}/${hub.city.slug}`, lastModified: now, changeFrequency: "weekly", priority: 0.7 },
    { url: `${base}${hub.basePath}`, lastModified: now, changeFrequency: "weekly", priority: 0.9 },
    ...hub.toc.map((t) => ({ url: `${base}${t.href}`, lastModified: now, changeFrequency: "monthly" as const, priority: 0.7 })),
    ...blogEntries,
  ];
}
