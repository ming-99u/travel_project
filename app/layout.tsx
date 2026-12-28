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

/**
 * 크리티컬 CSS (UX 5차): 외부 스타일시트가 늦게 도착해도 첫 화면이
 * 스타일 없는 링크 나열로 보이지 않게, 셸의 뼈대만 인라인으로 먼저 그린다.
 * 값은 globals.css의 최종 값과 같게 유지한다(충돌 없이 그대로 이어짐).
 */
const CRITICAL_CSS = `
*,*::before,*::after{box-sizing:border-box}
html{overflow-x:clip;scroll-padding-top:4.75rem}
body{margin:0;overflow-x:clip;background:#fff;color:#14181f;font-family:"Pretendard","Noto Sans KR","Apple SD Gothic Neo",system-ui,sans-serif;-webkit-font-smoothing:antialiased;word-break:keep-all}
a{color:inherit;text-decoration:none}
button,input,select,textarea{font:inherit}
img,svg{max-width:100%}
.home{min-height:100dvh;background:#fff;color:#14181f}
.home-shell{width:100%;max-width:72rem;margin-inline:auto;padding-inline:1rem}
.home-header{position:sticky;top:0;z-index:40;background:rgba(255,255,255,.92);border-bottom:1px solid #e3e6ea}
.home-header-inner{display:flex;align-items:center;gap:.5rem;min-height:4rem}
.home-logo{font-size:1.375rem;font-weight:800;letter-spacing:-.03em;white-space:nowrap}
.home-nav-login{margin-left:auto;display:inline-flex;align-items:center;min-height:44px;padding:.625rem .875rem;font-weight:700;white-space:nowrap}
.home-cta{display:inline-flex;align-items:center;min-height:44px;padding:.625rem 1.125rem;border-radius:999px;background:#000;color:#fff;font-size:.9375rem;font-weight:700;white-space:nowrap}
.home-panel-head h2{font-size:clamp(1.75rem,5vw,2.5rem);font-weight:800;letter-spacing:-.02em;line-height:1.25;margin:0}
.home-panel-head p{margin:.5rem 0 0;color:#59554c;line-height:1.65}
.home-trip-card{background:#fff;border:1px solid #e3e6ea;border-radius:14px;overflow:hidden;scroll-margin-top:4.75rem}
.home-trip-visual{background:#f4f5f7}
.home-trip-visual img{display:block;width:100%;height:auto}
.shared-track{display:flex;gap:12px;overflow-x:auto;scroll-snap-type:x mandatory}
.shared-card{flex:0 0 86%;scroll-snap-align:start;min-width:0}
.shared-toolbar{display:flex;gap:.5rem}
.shared-search{flex:1 1 auto;min-width:0;min-height:52px;padding:.75rem 1.25rem;border:1px solid #e3e6ea;border-radius:999px;background:#fff;font-size:16px}
.shared-sort{flex:none;min-height:52px;border:1px solid #e3e6ea;border-radius:999px;background:#fff;padding-inline:.75rem}
@media(min-width:640px){.home-shell{padding-inline:1.25rem}}
@media(min-width:768px){.home-shell{padding-inline:2rem}}
@media(max-width:959px){.home-lnb{position:fixed;inset-inline:.75rem;bottom:calc(.75rem + env(safe-area-inset-bottom));z-index:50;display:grid;grid-template-columns:repeat(5,1fr);padding:.375rem;border:1px solid #e3e6ea;border-radius:999px;background:#fff;box-shadow:0 8px 28px rgba(20,24,31,.14)}}
@media(min-width:960px){.shared-track{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));overflow:visible}.shared-card{flex:none}}
`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko">
      <head>
        <style dangerouslySetInnerHTML={{ __html: CRITICAL_CSS }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
