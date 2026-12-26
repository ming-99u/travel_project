"use client";

import { useState } from "react";
import { svgElementToPng, triggerBlobDownload } from "@/components/InfographicExport";

interface Props {
  /** 페이지에 인라인으로 그려진 인포그래픽 SVG 의 id */
  svgId: string;
  filename: string;
  width: number;
  height: number;
  background?: string;
  label?: string;
}

/** 공개 허브에 그려진 동선지도를 그대로 PNG 로 내려받는 버튼 */
export default function PngDownloadButton({ svgId, filename, width, height, background, label = "동선지도 PNG로 저장" }: Props) {
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);

  const onClick = async () => {
    const el = document.getElementById(svgId);
    if (!el || !(el instanceof SVGSVGElement)) {
      setStatus("지도를 찾지 못했어요.");
      return;
    }
    setBusy(true);
    try {
      const blob = await svgElementToPng(el, { width, height, background });
      triggerBlobDownload(blob, filename);
      setStatus(`PNG 저장 완료 (${(blob.size / 1024).toFixed(0)}KB)`);
    } catch (e) {
      setStatus(`저장 실패: ${e instanceof Error ? e.message : "오류"}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <span className="inline-flex items-center gap-2">
      <button type="button" onClick={onClick} disabled={busy} className="btn-ghost text-sm">
        {busy ? "만드는 중…" : label}
      </button>
      <span className="text-xs" style={{ color: "var(--muted)" }} aria-live="polite">
        {status}
      </span>
    </span>
  );
}
