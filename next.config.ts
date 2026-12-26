import type { NextConfig } from "next";

/** 공통 보안 헤더 (모아 4개 사이트와 같은 기조) */
const securityHeaders = [
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
];

/** 비공개 플래너(/app/*)는 어디에도 남기지 않고 색인하지 않는다 */
const privateHeaders = [
  { key: "Cache-Control", value: "private, no-store, max-age=0, must-revalidate" },
  { key: "X-Robots-Tag", value: "noindex, nofollow" },
];

/** 공개 여행기 페이지: 엣지 캐시 1시간 + stale-while-revalidate */
const publicCache = [
  { key: "Cache-Control", value: "public, max-age=0, s-maxage=3600, stale-while-revalidate=86400" },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  env: {
    NEXT_PUBLIC_GOOGLE_MAPS_API_KEY: process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY,
    NEXT_PUBLIC_SITE_URL: process.env.NEXT_PUBLIC_SITE_URL,
  },
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      { source: "/app", headers: privateHeaders },
      { source: "/app/:path*", headers: privateHeaders },
      { source: "/api/:path*", headers: privateHeaders },
      // 공유 링크(/s/<token>)는 토큰 소유자만 보는 비공개 페이지 — 캐시·색인 금지
      { source: "/s/:path*", headers: [...privateHeaders] },
      { source: "/au/:path*", headers: publicCache },
    ];
  },
};

export default nextConfig;
