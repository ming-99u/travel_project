"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { SegmentTransfer, TripSegment } from "@/lib/types";
import PlannerVectorMap from "@/components/PlannerVectorMap";

interface Props {
  segments: TripSegment[];
  transfers: SegmentTransfer[];
}

/* eslint-disable @typescript-eslint/no-explicit-any */
declare global {
  interface Window {
    google?: any;
    __travelPlacesInit?: () => void;
  }
}

const MODE_COLOR: Record<SegmentTransfer["mode"], string> = {
  train: "#2563eb",
  car: "#f97316",
  flight: "#e03131",
  bus: "#0f766e",
  ferry: "#0891b2",
  walk: "#6b7280",
};

function loadGoogleMaps(apiKey: string): Promise<any> {
  return new Promise((resolve, reject) => {
    if (typeof window === "undefined") return reject(new Error("no window"));
    if (window.google?.maps) return resolve(window.google.maps);
    const existing = document.getElementById("google-maps-js");
    if (existing) {
      existing.addEventListener("load", () => resolve(window.google?.maps));
      existing.addEventListener("error", () => reject(new Error("Google Maps 스크립트를 불러오지 못했어요.")));
      return;
    }
    const script = document.createElement("script");
    script.id = "google-maps-js";
    script.async = true;
    script.defer = true;
    script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(apiKey)}&loading=async&language=ko&region=KR`;
    script.onload = () => (window.google?.maps ? resolve(window.google.maps) : reject(new Error("Google Maps를 초기화하지 못했어요.")));
    script.onerror = () => reject(new Error("Google Maps 스크립트를 불러오지 못했어요. 키·리퍼러 제한을 확인해 주세요."));
    document.head.appendChild(script);
  });
}

export default function GoogleMapPanel({ segments, transfers }: Props) {
  const apiKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY || "";
  const [mode, setMode] = useState<"idle" | "loading" | "google" | "error">("idle");
  const [error, setError] = useState("");
  const mapEl = useRef<HTMLDivElement>(null);
  const mapRef = useRef<any>(null);

  const pins = segments
    .map((s, i) => ({ s, no: i + 1 }))
    .filter((p) => typeof p.s.lat === "number" && typeof p.s.lng === "number");

  const drawGoogle = useCallback(
    async (maps: any) => {
      if (!mapEl.current) return;
      const first = pins[0];
      if (!first) return;
      const map = new maps.Map(mapEl.current, {
        center: { lat: first.s.lat as number, lng: first.s.lng as number },
        zoom: 8,
        mapTypeControl: false,
        streetViewControl: false,
        fullscreenControl: true,
      });
      mapRef.current = map;
      const bounds = new maps.LatLngBounds();
      const posByNo = new Map<number, { lat: number; lng: number }>();
      pins.forEach((p) => {
        const pos = { lat: p.s.lat as number, lng: p.s.lng as number };
        posByNo.set(p.no, pos);
        bounds.extend(pos);
        new maps.Marker({
          position: pos,
          map,
          label: { text: String(p.no), color: "#ffffff", fontWeight: "800" },
          title: `${p.no}. ${p.s.title}`,
        });
      });
      transfers.forEach((t) => {
        const a = posByNo.get(t.from);
        const b = posByNo.get(t.to);
        if (!a || !b) return;
        new maps.Polyline({
          path: [a, b],
          map,
          strokeColor: MODE_COLOR[t.mode],
          strokeOpacity: 0.9,
          strokeWeight: 4,
          icons: t.mode === "flight" ? [{ icon: { path: maps.SymbolPath.CIRCLE, scale: 3 }, offset: "10%", repeat: "24px" }] : undefined,
        });
      });
      if (pins.length > 1) map.fitBounds(bounds, 64);
    },
    [pins, transfers],
  );

  const onLoad = async () => {
    if (!apiKey) return;
    setMode("loading");
    setError("");
    try {
      const maps = await loadGoogleMaps(apiKey);
      await drawGoogle(maps);
      setMode("google");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Google Maps를 불러오지 못했어요.");
      setMode("error");
    }
  };

  useEffect(() => {
    return () => {
      mapRef.current = null;
    };
  }, []);

  // 구글 지도 열기 링크 (키가 없어도 쓸 수 있는 무료 경로)
  const dirBase = "https://www.google.com/maps/dir/?api=1";
  const withCoords = pins;
  const fullRouteUrl =
    withCoords.length >= 2
      ? `${dirBase}&origin=${withCoords[0].s.lat},${withCoords[0].s.lng}&destination=${withCoords[withCoords.length - 1].s.lat},${withCoords[withCoords.length - 1].s.lng}&waypoints=${withCoords
          .slice(1, -1)
          .map((p) => `${p.s.lat},${p.s.lng}`)
          .join("|")}&travelmode=driving`
      : "";

  return (
    <div className="space-y-3">
      {mode === "google" ? (
        <div ref={mapEl} className="h-[420px] w-full overflow-hidden rounded-2xl border border-[var(--line)]" />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-[var(--line)]">
          <PlannerVectorMap segments={segments} transfers={transfers} />
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2 text-sm">
        {apiKey && mode !== "google" ? (
          <button type="button" onClick={onLoad} disabled={mode === "loading"} className="btn-primary">
            {mode === "loading" ? "Google 지도를 불러오는 중…" : "Google 지도 불러오기"}
          </button>
        ) : null}
        {fullRouteUrl ? (
          <a href={fullRouteUrl} target="_blank" rel="noopener noreferrer" className="btn-ghost">
            구글 지도에서 전체 동선 열기 ↗
          </a>
        ) : null}
        <span className="text-xs" style={{ color: "var(--muted)" }}>
          {apiKey
            ? "Google 지도는 클릭할 때만 불러옵니다(지도 로드 1회 = Dynamic Maps 1회)."
            : "NEXT_PUBLIC_GOOGLE_MAPS_API_KEY 가 없어 벡터 지도로 보여 줘요. 키를 넣으면 Google Maps 로 바뀝니다."}
        </span>
      </div>
      {error ? <p className="rounded-lg bg-red-50 px-3 py-2 text-xs text-red-800">{error} — 벡터 지도와 구글 지도 링크는 그대로 쓸 수 있어요.</p> : null}

      {pins.length > 0 ? (
        <ul className="grid gap-2 sm:grid-cols-2">
          {pins.map((p) => (
            <li key={p.s.id} className="flex items-center justify-between gap-2 rounded-xl border border-[var(--line)] px-3 py-2 text-sm">
              <span>
                <b>{p.no}.</b> {p.s.title}
                {p.s.region ? <span style={{ color: "var(--muted)" }}> · {p.s.region}</span> : null}
              </span>
              <a
                className="shrink-0 underline underline-offset-2"
                href={`https://www.google.com/maps/search/?api=1&query=${p.s.lat},${p.s.lng}`}
                target="_blank"
                rel="noopener noreferrer"
              >
                구글 지도에서 열기 ↗
              </a>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm" style={{ color: "var(--muted)" }}>
          좌표가 있는 구간이 없어요. 구간 카드에 lat/lng(수동 핀)를 넣으면 지도에 찍혀요.
        </p>
      )}
    </div>
  );
}
