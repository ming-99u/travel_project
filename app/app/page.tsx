import type { Metadata } from "next";
import MyTrips from "@/components/MyTrips";

export const metadata: Metadata = {
  title: "내 여행 — 트래블모아",
  robots: { index: false, follow: false, nocache: true },
};

/** 로그인한 사용자의 "내 여행" 대시보드 (비로그인은 /login 으로) */
export default function PlannerIndex() {
  return <MyTrips />;
}
