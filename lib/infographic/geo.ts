/**
 * 클린 벡터 지도 배경 (Natural Earth 1:10m land, 공개 도메인)
 * - 빅토리아(멜버른·그레이트오션로드) bbox 로 잘라 단순화한 해안선을 lib/infographic/geo/victoria-land.json 에 둔다.
 * - 등장방형(equirectangular) 투영 + 중앙 위도의 cos(lat) 가로 보정.
 * - 다른 지역 여행은 같은 형식의 GeoJSON 조각을 geo/ 에 추가하면 된다 (README 참고).
 */
import landJson from "@/lib/infographic/geo/victoria-land.json";

export interface GeoPoint {
  lat: number;
  lng: number;
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface LandFile {
  source: string;
  bbox: [number, number, number, number]; // [minLng, minLat, maxLng, maxLat]
  polygons: number[][][][]; // [polygon][ring][[lng,lat], ...]
}

const LAND = landJson as unknown as LandFile;

export interface Projection {
  project: (lng: number, lat: number) => [number, number];
  unproject: (x: number, y: number) => [number, number];
  bounds: { minLng: number; maxLng: number; minLat: number; maxLat: number };
  scale: number;
  k: number;
}

/** 핀 주변을 여유 있게 담는 등장방형 투영 (minSpan: 핀이 한 곳에 몰려도 최소 이만큼은 보여 준다) */
export function fitProjection(points: GeoPoint[], rect: Rect, padding = 0.16, minSpan = 0.35): Projection {
  const lat0 = points.length ? Math.min(...points.map((p) => p.lat)) : -38.5;
  const lat1 = points.length ? Math.max(...points.map((p) => p.lat)) : -37.8;
  const lng0 = points.length ? Math.min(...points.map((p) => p.lng)) : 143.0;
  const lng1 = points.length ? Math.max(...points.map((p) => p.lng)) : 145.0;
  const midLat = (lat0 + lat1) / 2;
  const midLng = (lng0 + lng1) / 2;
  const k = Math.cos((midLat * Math.PI) / 180);
  const xspan = Math.max((lng1 - lng0) * k, minSpan * k);
  const yspan = Math.max(lat1 - lat0, minSpan);
  const usableW = rect.w * (1 - padding * 2);
  const usableH = rect.h * (1 - padding * 2);
  const scale = Math.min(usableW / xspan, usableH / yspan);
  const cx = rect.x + rect.w / 2;
  const cy = rect.y + rect.h / 2;
  return {
    project: (lng, lat) => [cx + (lng - midLng) * k * scale, cy - (lat - midLat) * scale],
    unproject: (x, y) => [midLng + (x - cx) / (k * scale), midLat - (y - cy) / scale],
    bounds: { minLng: midLng - rect.w / 2 / (k * scale), maxLng: midLng + rect.w / 2 / (k * scale), minLat: midLat - rect.h / 2 / scale, maxLat: midLat + rect.h / 2 / scale },
    scale,
    k,
  };
}

/** 육지·섬 폴리곤 → SVG path d 문자열 배열 */
export function landPathStrings(projection: Projection, round = 0.1): string[] {
  const out: string[] = [];
  for (const polygon of LAND.polygons) {
    for (const ring of polygon) {
      if (!ring || ring.length < 3) continue;
      let d = "";
      for (let i = 0; i < ring.length; i++) {
        const [x, y] = projection.project(ring[i][0], ring[i][1]);
        const rx = Math.round(x / round) * round;
        const ry = Math.round(y / round) * round;
        d += `${i === 0 ? "M" : "L"}${rx} ${ry}`;
        if (i < ring.length - 1) d += " ";
      }
      out.push(d + " Z");
    }
  }
  return out;
}

export function inRect(x: number, y: number, r: Rect, pad = 0): boolean {
  return x >= r.x + pad && x <= r.x + r.w - pad && y >= r.y + pad && y <= r.y + r.h - pad;
}

/** 지도 위에 옅게 얹는 바다 이름 (투영 범위 안에 있을 때만 그린다) */
export const GEO_LABELS: { name: string; lat: number; lng: number }[] = [
  { name: "포트 필립 만", lat: -38.07, lng: 144.86 },
  { name: "배스 해협", lat: -39.0, lng: 143.6 },
];
