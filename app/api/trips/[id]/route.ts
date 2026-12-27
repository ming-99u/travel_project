import { NextResponse } from "next/server";
import { getD1 } from "@/lib/db";
import { requireProfile } from "@/lib/server/auth";
import type { TripState } from "@/lib/types";
import {deleteTripRow, getOwnedTripRow, listOptions, normalizeState, parseState, saveTripState, tripMetaFromRow} from "@/lib/server/store";
import { jsonFail, jsonOk, readJson } from "@/lib/server/route-helpers";

export const dynamic = "force-dynamic";

interface Ctx {
  params: Promise<{ id: string }>;
}

/** GET /api/trips/:id — 내 여행 전체(상태 문서 + 안 목록 + 공유 상태) */
export async function GET(req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  const db = await getD1();
  if (!db) return jsonFail("db_unavailable", 503);
  const auth = await requireProfile(db, req);
  if (!auth.profile) return auth.response;
  const profile = auth.profile;
  const row = await getOwnedTripRow(db, id, profile.id);
  if (!row) return jsonFail("trip_not_found", 404);
  const state = parseState(row.state_json);
  if (!state) return jsonFail("state_corrupt", 500);
  const options = await listOptions(db, row.id);
  return jsonOk({ trip: tripMetaFromRow(row, state), state, options });
}

/** PUT /api/trips/:id — 플래너 전체 상태 저장(자동 저장 · 문서 단위) */
export async function PUT(req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  const db = await getD1();
  if (!db) return jsonFail("db_unavailable", 503);
  const auth = await requireProfile(db, req);
  if (!auth.profile) return auth.response;
  const profile = auth.profile;
  const row = await getOwnedTripRow(db, id, profile.id);
  if (!row) return jsonFail("trip_not_found", 404);
  const body = await readJson<{ state?: TripState }>(req);
  if (!body?.state || typeof body.state !== "object" || !body.state.trip) return jsonFail("state_required", 400);
  const state = normalizeState(body.state);
  if (!state.trip.title) state.trip.title = row.title;
  await saveTripState(db, row, state);
  const saved = new Date().toISOString();
  return NextResponse.json({ ok: true, persisted: true, storage: "d1", savedAt: saved });
}

/** PATCH /api/trips/:id — 제목·기간·인원 등 메타 수정 */
export async function PATCH(req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  const db = await getD1();
  if (!db) return jsonFail("db_unavailable", 503);
  const auth = await requireProfile(db, req);
  if (!auth.profile) return auth.response;
  const profile = auth.profile;
  const row = await getOwnedTripRow(db, id, profile.id);
  if (!row) return jsonFail("trip_not_found", 404);
  const state = parseState(row.state_json);
  if (!state) return jsonFail("state_corrupt", 500);
  const body = await readJson<{ title?: string; startDate?: string; endDate?: string; travelers?: number; subtitle?: string; tagline?: string }>(req);
  if (!body) return jsonFail("invalid_json", 400);
  if (typeof body.title === "string" && body.title.trim()) state.trip.title = body.title.trim().slice(0, 80);
  if (typeof body.subtitle === "string") state.trip.subtitle = body.subtitle.slice(0, 80);
  if (typeof body.tagline === "string") state.trip.tagline = body.tagline.slice(0, 160);
  for (const k of ["startDate", "endDate"] as const) {
    const v = body[k];
    if (typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v)) state.trip[k] = v;
  }
  if (state.trip.endDate < state.trip.startDate) return jsonFail("end_before_start", 400);
  if (body.travelers !== undefined) {
    const n = Number(body.travelers);
    if (Number.isFinite(n) && n >= 1) state.trip.travelers = Math.min(50, Math.floor(n));
  }
  await saveTripState(db, row, state);
  return jsonOk({ trip: { ...tripMetaFromRow(row, state), title: state.trip.title, startDate: state.trip.startDate, endDate: state.trip.endDate } });
}

/** DELETE /api/trips/:id */
export async function DELETE(req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  const db = await getD1();
  if (!db) return jsonFail("db_unavailable", 503);
  const auth = await requireProfile(db, req);
  if (!auth.profile) return auth.response;
  const profile = auth.profile;
  const ok = await deleteTripRow(db, id, profile.id);
  if (!ok) return jsonFail("trip_not_found", 404);
  return jsonOk({ deleted: true });
}
