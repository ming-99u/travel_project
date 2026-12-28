"use client";

import { useState } from "react";
import type { TabProps } from "@/components/planner/types";
import InfographicStudio from "@/components/InfographicStudio";
import GoogleMapPanel from "@/components/GoogleMapPanel";

export default function MapTab({ state, update }: TabProps) {
  const [view, setView] = useState<"infographic" | "map">("infographic");

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <div className="inline-flex rounded-full border border-[var(--line)] bg-white p-1">
          <button
            type="button"
            className={`inline-flex min-h-11 items-center rounded-full px-4 py-1.5 text-sm font-bold ${view === "infographic" ? "bg-[var(--ink)] text-white" : ""}`}
            aria-pressed={view === "infographic"}
            onClick={() => setView("infographic")}
          >
            동선지도 인포그래픽
          </button>
          <button
            type="button"
            className={`inline-flex min-h-11 items-center rounded-full px-4 py-1.5 text-sm font-bold ${view === "map" ? "bg-[var(--ink)] text-white" : ""}`}
            aria-pressed={view === "map"}
            onClick={() => setView("map")}
          >
            지도 보기
          </button>
        </div>
        <p className="text-xs" style={{ color: "var(--muted)" }}>
          인포그래픽은 브라우저에서 바로 그려요(서버 호출 0). 예약번호·이메일·탑승객 실명은 데이터 모델에 아예 들어오지 않아요.
        </p>
      </div>

      {view === "infographic" ? (
        <InfographicStudio state={state} update={update} />
      ) : (
        <div className="card p-4">
          <GoogleMapPanel segments={state.segments} transfers={state.transfers} />
        </div>
      )}
    </div>
  );
}
