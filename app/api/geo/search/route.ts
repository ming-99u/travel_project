import { NextResponse } from "next/server";
import { getD1 } from "@/lib/db";
import { GEO_USER_AGENT, normalizeQuery, searchPlaces, type GeoPlace } from "@/lib/geo";

export const dynamic = "force-dynamic";

const CACHE_TTL_MS = 7 * 24 * 3600 * 1000;
const WINDOW_MS = 60_000;
const MAX_PER_WINDOW = 30;
/** Nominatim 사용 정책: 초당 1회 이하 — 전역 마지막 호출 시각 기준으로 간격을 둔다 */
const NOMINATIM_MIN_GAP_MS = 1100;

// 간단한 인메모리 레이트리밋 + Nominatim 예의용 마지막 호출 시각
const hits = new Map<string, number[]>();
let lastNominatimAt = 0;

function rateLimited(key: string): boolean {
  const now = Date.now();
  const list = (hits.get(key) ?? []).filter((t) => now - t < WINDOW_MS);
  if (list.length >= MAX_PER_WINDOW) {
    hits.set(key, list);
    return true;
  }
  list.push(now);
  hits.set(key, list);
  if (hits.size > 500) {
    for (const [k, v] of hits) if (v.every((t) => now - t > WINDOW_MS)) hits.delete(k);
  }
  return false;
}

async function getEnv(): Promise<Record<string, unknown> | undefined> {
  try {
    const mod = await import("@opennextjs/cloudflare");
    const ctx = await mod.getCloudflareContext({ async: true });
    return (await ctx)?.env as Record<string, unknown> | undefined;
  } catch {
    return undefined;
  }
}

/** 업스트림 fetch 래퍼 — User-Agent 강제 + 요청 타임아웃 + Nominatim 초당 1회 간격 */
function politeFetch(): typeof fetch {
  const wrapped = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const url = String(input instanceof Request ? input.url : input);
    const headers = new Headers(init?.headers);
    if (!headers.has("User-Agent")) headers.set("User-Agent", GEO_USER_AGENT);
    if (url.includes("nominatim.openstreetmap.org")) {
      const wait = NOMINATIM_MIN_GAP_MS - (Date.now() - lastNominatimAt);
      if (wait > 0) await new Promise((r) => setTimeout(r, Math.min(wait, NOMINATIM_MIN_GAP_MS)));
      lastNominatimAt = Date.now();
    }
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 5000);
    try {
      return await fetch(input, { ...init, headers, signal: ctrl.signal });
    } finally {
      clearTimeout(timer);
    }
  };
  return wrapped as unknown as typeof fetch;
}

/** GET /api/geo/search?q=...&near=lat,lng — 무료 멀티 프로바이더(Photon·Nominatim·Open-Meteo) 한글 최적화 검색 + D1 캐시 + 레이트리밋 */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const q = (url.searchParams.get("q") ?? "").trim().slice(0, 120);
  if (q.length < 2) return NextResponse.json({ ok: false, error: "query_too_short", results: [] }, { status: 400 });
  const ip = req.headers.get("cf-connecting-ip") ?? req.headers.get("x-forwarded-for") ?? "local";
  if (rateLimited(ip)) return NextResponse.json({ ok: false, error: "rate_limited", results: [] }, { status: 429 });

  const nearRaw = url.searchParams.get("near");
  let near: { lat: number; lng: number } | undefined;
  if (nearRaw) {
    const [lat, lng] = nearRaw.split(",").map(Number);
    if (Number.isFinite(lat) && Number.isFinite(lng)) near = { lat, lng };
  }
  const limit = Math.min(8, Math.max(1, Number(url.searchParams.get("limit")) || 6));
  // V3: 검색 엔진·별칭이 바뀌었으므로 캐시 키 접두사를 올려 예전(부정확) 캐시를 쓰지 않는다
  const cacheKey = `s3:${normalizeQuery(q)}:${near ? `${near.lat.toFixed(1)},${near.lng.toFixed(1)}` : "-"}:${limit}`;
  const db = await getD1();
  const nowIso = new Date().toISOString();

  if (db) {
    try {
      const row = await db.prepare("SELECT payload_json FROM tp_geo_cache WHERE cache_key = ? AND expires_at > ?").bind(cacheKey, nowIso).first();
      if (row) {
        const results = JSON.parse(String(row.payload_json)) as GeoPlace[];
        return NextResponse.json({ ok: true, results, cached: true, provider: "cache" });
      }
    } catch {
      /* 캐시 테이블이 아직 없으면 그냥 진행 */
    }
  }

  const env = await getEnv();
  try {
    const { results, provider } = await searchPlaces(q, { near, limit }, env, politeFetch());
    if (db && results.length > 0) {
      const expires = new Date(Date.now() + CACHE_TTL_MS).toISOString();
      await db
        .prepare(
          `INSERT INTO tp_geo_cache (cache_key, payload_json, expires_at) VALUES (?, ?, ?)
           ON CONFLICT(cache_key) DO UPDATE SET payload_json = excluded.payload_json, expires_at = excluded.expires_at, created_at = datetime('now')`,
        )
        .bind(cacheKey, JSON.stringify(results), expires)
        .run()
        .catch(() => undefined);
    }
    return NextResponse.json({ ok: true, results, cached: false, provider });
  } catch {
    return NextResponse.json({ ok: false, error: "upstream_failed", results: [] }, { status: 502 });
  }
}
