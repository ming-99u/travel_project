import type { Metadata } from "next";
import MyTrips from "@/components/MyTrips";

export const metadata: Metadata = {
  title: "내 여행 — 트립모아",
  robots: { index: false, follow: false, nocache: true },
};

/** V2: 로그인 없이 바로 쓰는 게스트 세션의 "내 여행" 대시보드 */
export default function PlannerIndex() {
  return <MyTrips />;
}
