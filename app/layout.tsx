import type { Metadata } from "next";
import "./globals.css";
import { DEFAULT_OG_IMAGE, DEFAULT_OG_IMAGE_PATH } from "@/lib/og";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://travel.mmiinngg.com";
const siteTitle = "트래블모아 — 여행 플래너에서 동선지도·날짜별 여행기까지";
const siteDescription =
  "여행 전용 플랫폼. 한눈에 설계하는 여행 계획·공유·지출·예약 관리부터 동선 한 장 인포그래픽과 날짜별 여행 블로그까지.";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: siteTitle,
    template: "%s | 트래블모아",
  },
  description: siteDescription,
  robots: { index: true, follow: true },
  openGraph: {
    type: "website",
    locale: "ko_KR",
    siteName: "트래블모아",
    title: siteTitle,
    description: siteDescription,
    images: [DEFAULT_OG_IMAGE],
  },
  twitter: {
    card: "summary_large_image",
    title: siteTitle,
    description: siteDescription,
    images: [DEFAULT_OG_IMAGE_PATH],
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko">
      <body>{children}</body>
    </html>
  );
}
