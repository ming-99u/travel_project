import { getD1 } from "@/lib/db";
import { requireProfile } from "@/lib/server/auth";
import {getOwnedTripRow, setShare} from "@/lib/server/store";
import { jsonFail, jsonOk, readJson } from "@/lib/server/route-helpers";

export const dynamic = "force-dynamic";

interface Ctx {
  params: Promise<{ id: string }>;
}

/** GET /api/trips/:id/share — 공유 상태 */
export async function GET(req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  const db = await getD1();
  if (!db) return jsonFail("db_unavailable", 503);
  const auth = await requireProfile(db, req);
  if (!auth.profile) return auth.response;
  const profile = auth.profile;
  const row = await getOwnedTripRow(db, id, profile.id);
  if (!row) return jsonFail("trip_not_found", 404);
  return jsonOk({ enabled: Boolean(row.share_enabled), token: row.share_token, path: row.share_token ? `/s/${row.share_token}` : null });
}

/** POST /api/trips/:id/share — { enabled: true|false } 공유 ON/OFF (토큰은 꺼도 유지) */
export async function POST(req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  const db = await getD1();
  if (!db) return jsonFail("db_unavailable", 503);
  const auth = await requireProfile(db, req);
  if (!auth.profile) return auth.response;
  const profile = auth.profile;
  const row = await getOwnedTripRow(db, id, profile.id);
  if (!row) return jsonFail("trip_not_found", 404);
  const body = await readJson<{ enabled?: boolean }>(req);
  if (!body || typeof body.enabled !== "boolean") return jsonFail("enabled_required", 400);
  const out = await setShare(db, row, body.enabled);
  return jsonOk({ enabled: out.enabled, token: out.token, path: out.token ? `/s/${out.token}` : null });
}
