import type { Metadata } from "next";
import AuthGate from "@/components/AuthGate";

/** 로그인 전용 플래너 영역 — 검색 색인 금지 + 비로그인은 /login으로 (next 보존) */
export const metadata: Metadata = {
  title: "내 여행 플래너",
  robots: { index: false, follow: false, nocache: true },
};

export default function PlannerLayout({ children }: { children: React.ReactNode }) {
  return <AuthGate>{children}</AuthGate>;
}
