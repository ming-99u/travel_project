import type { Metadata } from "next";
import "./globals.css";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://travel.mmiinngg.com";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "트립모아 — 여행 플래너에서 동선지도·날짜별 여행기까지",
    template: "%s | 트립모아",
  },
  description:
    "여행 계획(일정·숙소·체크리스트·예산)을 그대로 동선지도 인포그래픽과 날짜별 여행기 시리즈로 발행하는 개인 여행 플래너.",
  robots: { index: true, follow: true },
  openGraph: {
    type: "website",
    locale: "ko_KR",
    siteName: "트립모아",
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko">
      <body>{children}</body>
    </html>
  );
}
