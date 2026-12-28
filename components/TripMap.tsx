"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import "leaflet/dist/leaflet.css";
import type * as LeafletNS from "leaflet";
import { escapeHtml } from "@/lib/markdown";

export interface TripMapPin {
  id: string;
  lat: number;
  lng: number;
  /** 핀 안에 넣을 짧은 표시(번호 등) */
  label?: string;
  color?: string;
  /** 마우스 오버 시 보여 줄 이름 */
  tooltip?: string;
  kind?: "segment" | "item";
}

export interface TripMapPath {
  /** [lat, lng] 목록 */
  points: [number, number][];
  color?: string;
  dashed?: boolean;
}

interface Props {
  pins: TripMapPin[];
  paths?: TripMapPath[];
  height?: number;
  onMapClick?: (lat: number, lng: number) => void;
  interactive?: boolean;
  className?: string;
  ariaLabel?: string;
  /** 이 값이 바뀌면 지도가 그 위치로 부드럽게 이동한다(검색 결과 선택 등) */
  focus?: { lat: number; lng: number; zoom?: number; key: string | number } | null;
  /** 핀(번호 원)을 클릭하면 그 핀의 id 를 알려 준다 — 미니 상세 팝업용 */
  onPinClick?: (pinId: string) => void;
}

/**
 * OpenStreetMap 타일 + Leaflet 지도 (무료 · API 키 없음).
 * 핀은 외부 이미지 없이 divIcon(번호 원)으로 그려 번들러 문제를 피한다.
 * 추후 Google Maps 키를 넣으면 같은 핀/경로 데이터를 GoogleMapPanel 로 갈아끼우면 된다.
 */
export default function TripMap({ pins, paths = [], height = 420, onMapClick, onPinClick, interactive = true, className = "", ariaLabel = "여행 동선 지도", focus = null }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<LeafletNS.Map | null>(null);
  const layerRef = useRef<LeafletNS.LayerGroup | null>(null);
  const LRef = useRef<typeof LeafletNS | null>(null);
  const clickRef = useRef(onMapClick);
  clickRef.current = onMapClick;
  const pinClickRef = useRef(onPinClick);
  pinClickRef.current = onPinClick;
  const interactiveRef = useRef(interactive);
  interactiveRef.current = interactive;
  const pinsRef = useRef(pins);
  pinsRef.current = pins;
  const pathsRef = useRef(paths);
  pathsRef.current = paths;
  // Leaflet 비동기 로드가 끝나 지도·레이어가 준비되면 1 올려 핀/경로를 다시 그린다
  const [ready, setReady] = useState(0);
  const focusSig = focus ? `${focus.key}:${focus.lat.toFixed(5)},${focus.lng.toFixed(5)}` : "";

  const sig = useMemo(
    () =>
      JSON.stringify({
        pins: pins.map((p) => [p.id, p.lat.toFixed(5), p.lng.toFixed(5), p.label, p.color, p.tooltip]),
        paths: paths.map((p) => [p.points.map((q) => [q[0].toFixed(5), q[1].toFixed(5)]), p.color, p.dashed]),
      }),
    [pins, paths],
  );

  // 지도 생성 (한 번)
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const L = (await import("leaflet")).default;
      if (cancelled || !containerRef.current || mapRef.current) return;
      LRef.current = L;
      // 핀이 이미 있으면 그 근처에서 지도를 시작해 쓸모없는 세계 지도 타일 요청을 줄인다
      const firstPin = pinsRef.current.find((p) => Number.isFinite(p.lat) && Number.isFinite(p.lng));
      const map = L.map(containerRef.current, {
        center: firstPin ? [firstPin.lat, firstPin.lng] : [20, 10],
        zoom: firstPin ? 12 : 2,
        zoomControl: interactiveRef.current,
        dragging: interactiveRef.current,
        scrollWheelZoom: interactiveRef.current,
        doubleClickZoom: interactiveRef.current,
        attributionControl: true,
      });
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a>',
      }).addTo(map);
      map.on("click", (e: LeafletNS.LeafletMouseEvent) => {
        if (clickRef.current) clickRef.current(e.latlng.lat, e.latlng.lng);
      });
      mapRef.current = map;
      layerRef.current = L.layerGroup().addTo(map);
      setReady((n) => n + 1);
      // 첫 레이아웃 후 크기 재계산 (탭 전환·늦은 마운트 대비)
      setTimeout(() => map.invalidateSize(), 60);
    })();
    return () => {
      cancelled = true;
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
        layerRef.current = null;
      }
    };
  }, []);

  // 핀·경로 갱신
  useEffect(() => {
    const L = LRef.current;
    const map = mapRef.current;
    const layer = layerRef.current;
    if (!L || !map || !layer) return;
    layer.clearLayers();

    const latestPins = pinsRef.current;
    const latestPaths = pathsRef.current;
    for (const path of latestPaths) {
      if (!path.points || path.points.length < 2) continue;
      L.polyline(path.points, {
        color: path.color || "#0f6b73",
        weight: 4,
        opacity: 0.85,
        dashArray: path.dashed ? "8 7" : undefined,
        lineCap: "round",
      }).addTo(layer);
    }

    const bounds: [number, number][] = [];
    for (const pin of latestPins) {
      if (!Number.isFinite(pin.lat) || !Number.isFinite(pin.lng)) continue;
      bounds.push([pin.lat, pin.lng]);
      const color = pin.color || "#e03131";
      const label = escapeHtml(pin.label ?? "");
      const icon = L.divIcon({
        className: "trip-pin",
        html: `<div data-pin-id="${escapeHtml(pin.id)}" title="${escapeHtml(pin.tooltip || "")}" style="width:28px;height:28px;border-radius:9999px;background:${escapeHtml(color)};color:#fff;font:800 13px/28px sans-serif;text-align:center;border:2.5px solid #fffdf9;box-shadow:0 1px 4px rgba(0,0,0,.35);cursor:pointer;">${label}</div>`,
        iconSize: [28, 28],
        iconAnchor: [14, 14],
        tooltipAnchor: [0, -14],
      });
      const marker = L.marker([pin.lat, pin.lng], { icon, keyboard: false }).addTo(layer);
      marker.on("click", () => {
        if (pinClickRef.current) pinClickRef.current(pin.id);
      });
      if (pin.tooltip) marker.bindTooltip(escapeHtml(pin.tooltip), { direction: "top", offset: [0, -12], className: "trip-pin-tip" });
    }

    map.invalidateSize();
    if (bounds.length === 1) {
      map.setView(bounds[0], 13);
    } else if (bounds.length > 1) {
      map.fitBounds(bounds, { padding: [30, 30], maxZoom: 13 });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sig, ready]);

  // 검색 결과·선택한 장소로 부드럽게 이동 (핀 갱신 fitBounds 뒤에 실행되도록 이 효과를 뒤에 둔다)
  useEffect(() => {
    const map = mapRef.current;
    if (!focus || !map) return;
    map.flyTo([focus.lat, focus.lng], focus.zoom ?? 15, { duration: 0.8 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusSig, ready]);

  return (
    <div className={`trip-map-wrap relative z-0 w-full overflow-hidden rounded-2xl border border-[var(--line)] bg-[#e8eef2] ${className}`} style={{ height }}>
      <div ref={containerRef} role="application" aria-label={ariaLabel} aria-busy={ready === 0} className="h-full w-full" data-testid="trip-map" />
      {ready === 0 ? (
        <p className="trip-map-loading" role="status">
          <span className="trip-map-spinner" aria-hidden="true" />
          지도를 불러오는 중이에요
        </p>
      ) : null}
    </div>
  );
}
