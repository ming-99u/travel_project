import { NextResponse } from "next/server";
import { getD1 } from "@/lib/db";
import { normalizeQuery, pickProvider, type GeoPlace } from "@/lib/geo";

export const dynamic = "force-dynamic";

const CACHE_TTL_MS = 7 * 24 * 3600 * 1000;
const WINDOW_MS = 60_000;
const MAX_PER_WINDOW = 30;

// 간단한 인메모리 레이트리밋 + Nominatim 예의(초당 1회 이하)용 마지막 호출 시각
const hits = new Map<string, number[]>();
let lastUpstreamAt = 0;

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

/** GET /api/geo/search?q=...&near=lat,lng — 무료 OSM(Nominatim) 프록시 + D1 캐시 + 레이트리밋 */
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
  const cacheKey = `s:${normalizeQuery(q)}:${near ? `${near.lat.toFixed(1)},${near.lng.toFixed(1)}` : "-"}:${limit}`;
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
  const provider = pickProvider(env);
  // Nominatim 사용 정책: 초당 1회 이하
  const wait = 1100 - (Date.now() - lastUpstreamAt);
  if (provider.name === "osm" && wait > 0) await new Promise((r) => setTimeout(r, Math.min(wait, 1200)));
  lastUpstreamAt = Date.now();
  try {
    const results = (await provider.search(q, { near, limit })).slice(0, limit);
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
    return NextResponse.json({ ok: true, results, cached: false, provider: provider.name });
  } catch {
    return NextResponse.json({ ok: false, error: "upstream_failed", results: [] }, { status: 502 });
  }
}
