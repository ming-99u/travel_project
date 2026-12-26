import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  const base = process.env.NEXT_PUBLIC_SITE_URL || "https://travel.mmiinngg.com";
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        // 비공개 플래너·개인 API·공유 토큰 페이지는 색인하지 않는다 (AI·검색 봇 허용은 공개 페이지에 한해 유지)
        disallow: ["/app/", "/app", "/api/", "/s/"],
      },
    ],
    sitemap: `${base}/sitemap.xml`,
    host: base,
  };
}
