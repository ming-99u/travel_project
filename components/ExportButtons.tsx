"use client";

import { useState } from "react";
import type { ShareView } from "@/lib/share";
import { buildItineraryHtml, buildItineraryIcs, buildItineraryText, exportFileName } from "@/lib/itinerary-export";

function download(name: string, content: string, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** 오프라인·인쇄용 일정 저장 — 파일은 이 기기에서 바로 만들어져요 (서버 전송 없음) */
export default function ExportButtons({ view }: { view: ShareView }) {
  const [done, setDone] = useState("");
  const save = (kind: "txt" | "html" | "ics") => {
    if (kind === "txt") download(exportFileName(view, "txt"), buildItineraryText(view), "text/plain;charset=utf-8");
    if (kind === "html") download(exportFileName(view, "html"), buildItineraryHtml(view), "text/html;charset=utf-8");
    if (kind === "ics") download(exportFileName(view, "ics"), buildItineraryIcs(view), "text/calendar;charset=utf-8");
    setDone(kind === "ics" ? "캘린더 파일을 저장했어요. 캘린더 앱에서 열면 일정이 들어가요." : "파일을 저장했어요. 인터넷 없이 열어 볼 수 있어요.");
  };
  return (
    <div data-testid="export-buttons">
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn-primary text-sm" onClick={() => save("html")} data-testid="export-print">
          인쇄용 일정 저장
        </button>
        <button type="button" className="btn-ghost text-sm" onClick={() => save("txt")} data-testid="export-text">
          텍스트로 저장
        </button>
        <button type="button" className="btn-ghost text-sm" onClick={() => save("ics")} data-testid="export-ics">
          캘린더에 넣기 (.ics)
        </button>
      </div>
      {done ? (
        <p className="mt-2 text-xs text-emerald-800" role="status">
          {done}
        </p>
      ) : null}
    </div>
  );
}
