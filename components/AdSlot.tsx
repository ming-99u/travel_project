"use client";

import { useEffect, useRef } from "react";
import { adSenseConfig } from "@/lib/monetization";

declare global {
  interface Window {
    adsbygoogle?: unknown[];
  }
}

let scriptRequested = false;

function ensureAdSenseScript(clientId: string) {
  if (scriptRequested || typeof document === "undefined") return;
  scriptRequested = true;
  const script = document.createElement("script");
  script.async = true;
  script.crossOrigin = "anonymous";
  script.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(clientId)}`;
  document.head.appendChild(script);
}

/**
 * AdSense 광고 슬롯 — NEXT_PUBLIC_ADSENSE_CLIENT_ID 와 해당 슬롯 ID가
 * 설정된 경우에만 렌더한다. 미설정 시 아무것도 그리지 않아 레이아웃이 깨지지 않는다.
 * 인포그래픽 PNG 내보내기에는 절대 들어가지 않는다 (웹 화면 전용).
 */
export default function AdSlot({ slot, className = "" }: { slot: "home" | "hub" | "blog"; className?: string }) {
  const config = adSenseConfig();
  const slotId = config?.slots[slot];
  const pushed = useRef(false);

  useEffect(() => {
    if (!config || !slotId || pushed.current) return;
    pushed.current = true;
    ensureAdSenseScript(config.clientId);
    try {
      (window.adsbygoogle = window.adsbygoogle || []).push({});
    } catch {
      // 광고 차단·로드 실패 시 조용히 비워 둔다
    }
  }, [config, slotId]);

  if (!config || !slotId) return null;
  return (
    <div className={`mx-auto w-full max-w-3xl ${className}`} aria-label="광고">
      <p className="mb-1 text-center text-[10px] font-bold tracking-widest" style={{ color: "var(--muted)" }}>
        광고
      </p>
      <ins
        className="adsbygoogle"
        style={{ display: "block" }}
        data-ad-client={config.clientId}
        data-ad-slot={slotId}
        data-ad-format="auto"
        data-full-width-responsive="true"
      />
    </div>
  );
}
