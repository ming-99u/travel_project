import type { Metadata } from "next";
import PlannerWorkspace from "@/components/PlannerWorkspace";

export const metadata: Metadata = {
  title: "여행 플래너 워크스페이스",
  robots: { index: false, follow: false, nocache: true },
};

export default async function TripWorkspacePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <PlannerWorkspace tripId={decodeURIComponent(id)} />;
}
