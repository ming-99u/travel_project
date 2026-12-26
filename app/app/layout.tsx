import type { Metadata } from "next";

/** 비공개 플래너 영역 — 검색 색인 금지 + 캐시 금지 (next.config.ts 헤더와 함께 이중으로 건다) */
export const metadata: Metadata = {
  title: "내 여행 플래너",
  robots: { index: false, follow: false, nocache: true },
};

export default function PlannerLayout({ children }: { children: React.ReactNode }) {
  return children;
}
