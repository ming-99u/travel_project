import { NextResponse } from "next/server";
import { getD1 } from "@/lib/db";
import { requireProfile } from "@/lib/server/auth";
import { mergeEditorSave, stateForRole } from "@/lib/coedit";
import { bumpTripVersion, getTripAccess, getTripVersion } from "@/lib/server/members";
import type { TripState } from "@/lib/types";
import { deleteTripRow, listOptions, normalizeState, parseState, saveTripState, tripMetaFromRow } from "@/lib/server/store";
import { jsonFail, jsonOk, readJson } from "@/lib/server/route-helpers";

export const dynamic = "force-dynamic";

interface Ctx {
  params: Promise<{ id: string }>;
}

/** GET /api/trips/:id — 소유자/편집자 여행 전체. 편집자는 개인 메모·공유 토큰 없이, 안 목록은 소유자만. */
export async function GET(req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  const db = await getD1();
  if (!db) return jsonFail("db_unavailable", 503);
  const auth = await requireProfile(db, req);
  if (!auth.profile) return auth.response;
  const access = await getTripAccess(db, id, auth.profile);
  if (!access) return jsonFail("trip_not_found", 404);
  const { row, role } = access;
  const state = parseState(row.state_json);
  if (!state) return jsonFail("state_corrupt", 500);
  const options = role === "owner" ? await listOptions(db, row.id) : [];
  const meta = tripMetaFromRow(row, state);
  if (role !== "owner") {
    meta.shareEnabled = false;
    meta.shareToken = null;
    meta.privateMemo = "";
    meta.budgetNote = "";
  }
  return jsonOk({ trip: meta, state: stateForRole(state, role), options, role, version: await getTripVersion(db, row.id) });
}

/** PUT /api/trips/:id — 플래너 전체 상태 저장. baseVersion이 낡으면 409(동시 편집 충돌). */
export async function PUT(req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  const db = await getD1();
  if (!db) return jsonFail("db_unavailable", 503);
  const auth = await requireProfile(db, req);
  if (!auth.profile) return auth.response;
  const access = await getTripAccess(db, id, auth.profile);
  if (!access) return jsonFail("trip_not_found", 404);
  const { row, role } = access;
  const body = await readJson<{ state?: TripState; baseVersion?: number }>(req);
  if (!body?.state || typeof body.state !== "object" || !body.state.trip) return jsonFail("state_required", 400);
  const currentVersion = await getTripVersion(db, row.id);
  if (typeof body.baseVersion === "number" && body.baseVersion !== currentVersion) {
    return jsonFail("version_conflict", 409, { version: currentVersion });
  }
  let state = normalizeState(body.state);
  if (!state.trip.title) state.trip.title = row.title;
  if (role === "editor") {
    const existing = parseState(row.state_json);
    if (!existing) return jsonFail("state_corrupt", 500);
    state = mergeEditorSave(state, existing);
  }
  await saveTripState(db, row, state);
  const version = await bumpTripVersion(db, row.id);
  return NextResponse.json({ ok: true, persisted: true, storage: "d1", savedAt: new Date().toISOString(), version });
}

/** PATCH /api/trips/:id — 제목·기간·인원 등 메타 수정 (소유자/편집자) */
export async function PATCH(req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  const db = await getD1();
  if (!db) return jsonFail("db_unavailable", 503);
  const auth = await requireProfile(db, req);
  if (!auth.profile) return auth.response;
  const access = await getTripAccess(db, id, auth.profile);
  if (!access) return jsonFail("trip_not_found", 404);
  const { row, role } = access;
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
  await bumpTripVersion(db, row.id);
  const meta = tripMetaFromRow(row, state);
  if (role !== "owner") {
    meta.shareEnabled = false;
    meta.shareToken = null;
    meta.privateMemo = "";
    meta.budgetNote = "";
  }
  return jsonOk({ trip: { ...meta, title: state.trip.title, startDate: state.trip.startDate, endDate: state.trip.endDate }, role });
}

/** DELETE /api/trips/:id — 소유자만 */
export async function DELETE(req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  const db = await getD1();
  if (!db) return jsonFail("db_unavailable", 503);
  const auth = await requireProfile(db, req);
  if (!auth.profile) return auth.response;
  const ok = await deleteTripRow(db, id, auth.profile.id);
  if (!ok) return jsonFail("trip_not_found", 404);
  return jsonOk({ deleted: true });
}
