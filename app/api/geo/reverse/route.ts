import { NextResponse } from "next/server";
import { getD1 } from "@/lib/db";
import { pickProvider, type GeoPlace } from "@/lib/geo";

export const dynamic = "force-dynamic";

const CACHE_TTL_MS = 30 * 24 * 3600 * 1000;
let lastUpstreamAt = 0;

async function getEnv(): Promise<Record<string, unknown> | undefined> {
  try {
    const mod = await import("@opennextjs/cloudflare");
    const ctx = await mod.getCloudflareContext({ async: true });
    return (await ctx)?.env as Record<string, unknown> | undefined;
  } catch {
    return undefined;
  }
}

/** GET /api/geo/reverse?lat=..&lng=.. — 지도 클릭 지점의 장소 이름 찾기 (무료 OSM 프록시 + 캐시) */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const lat = Number(url.searchParams.get("lat"));
  const lng = Number(url.searchParams.get("lng"));
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
    return NextResponse.json({ ok: false, error: "invalid_coordinates", place: null }, { status: 400 });
  }
  const cacheKey = `r:${lat.toFixed(4)},${lng.toFixed(4)}`;
  const db = await getD1();
  const nowIso = new Date().toISOString();
  if (db) {
    try {
      const row = await db.prepare("SELECT payload_json FROM tp_geo_cache WHERE cache_key = ? AND expires_at > ?").bind(cacheKey, nowIso).first();
      if (row) {
        return NextResponse.json({ ok: true, place: JSON.parse(String(row.payload_json)) as GeoPlace, cached: true });
      }
    } catch {
      /* ignore */
    }
  }
  const env = await getEnv();
  const provider = pickProvider(env);
  const wait = 1100 - (Date.now() - lastUpstreamAt);
  if (provider.name === "osm" && wait > 0) await new Promise((r) => setTimeout(r, Math.min(wait, 1200)));
  lastUpstreamAt = Date.now();
  try {
    const place = await provider.reverse(lat, lng);
    if (!place) return NextResponse.json({ ok: true, place: null });
    if (db) {
      const expires = new Date(Date.now() + CACHE_TTL_MS).toISOString();
      await db
        .prepare(
          `INSERT INTO tp_geo_cache (cache_key, payload_json, expires_at) VALUES (?, ?, ?)
           ON CONFLICT(cache_key) DO UPDATE SET payload_json = excluded.payload_json, expires_at = excluded.expires_at, created_at = datetime('now')`,
        )
        .bind(cacheKey, JSON.stringify(place), expires)
        .run()
        .catch(() => undefined);
    }
    return NextResponse.json({ ok: true, place });
  } catch {
    return NextResponse.json({ ok: false, error: "upstream_failed", place: null }, { status: 502 });
  }
}
