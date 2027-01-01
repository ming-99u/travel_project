import { getD1 } from "@/lib/db";
import { requireProfile } from "@/lib/server/auth";
import { bumpTripVersion, getTripAccess } from "@/lib/server/members";
import {parseState, saveTripState} from "@/lib/server/store";
import { addItem, deleteItem, updateItem } from "@/lib/trip-mutations";
import { jsonFail, jsonOk, readJson, searchParam } from "@/lib/server/route-helpers";

export const dynamic = "force-dynamic";

interface Ctx {
  params: Promise<{ id: string }>;
}

/** GET /api/trips/:id/items — 일정 항목 전체(일차 정보 포함) */
export async function GET(req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  const db = await getD1();
  if (!db) return jsonFail("db_unavailable", 503);
  const auth = await requireProfile(db, req);
  if (!auth.profile) return auth.response;
  const profile = auth.profile;
  const access = await getTripAccess(db, id, profile);
  if (!access) return jsonFail("trip_not_found", 404);
  const row = access.row;
  const state = parseState(row.state_json);
  if (!state) return jsonFail("state_corrupt", 500);
  const items = state.days
    .slice()
    .sort((a, b) => a.no - b.no)
    .flatMap((d) => d.items.map((it) => ({ dayId: d.id, dayNo: d.no, date: d.date, ...it, ...(access.role === "owner" ? {} : { note: "" }) })));
  return jsonOk({ items });
}

/** POST /api/trips/:id/items — 장소 검색·지도 클릭 결과를 일차·시간에 바로 저장 */
export async function POST(req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  const db = await getD1();
  if (!db) return jsonFail("db_unavailable", 503);
  const auth = await requireProfile(db, req);
  if (!auth.profile) return auth.response;
  const profile = auth.profile;
  const access = await getTripAccess(db, id, profile);
  if (!access) return jsonFail("trip_not_found", 404);
  const row = access.row;
  const state = parseState(row.state_json);
  if (!state) return jsonFail("state_corrupt", 500);
  const body = await readJson(req);
  if (!body) return jsonFail("invalid_json", 400);
  if (access.role !== "owner") delete (body as Record<string, unknown>).note;
  const out = addItem(state, body as { dayId: string });
  if (!out) return jsonFail("day_or_text_required", 400, { days: state.days.map((d) => ({ id: d.id, no: d.no })) });
  await saveTripState(db, row, state);
  await bumpTripVersion(db, row.id);
  return jsonOk({ item: out.item, dayId: out.dayId }, { status: 201 });
}

/** PATCH /api/trips/:id/items — { itemId, ...patch } */
export async function PATCH(req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  const db = await getD1();
  if (!db) return jsonFail("db_unavailable", 503);
  const auth = await requireProfile(db, req);
  if (!auth.profile) return auth.response;
  const profile = auth.profile;
  const access = await getTripAccess(db, id, profile);
  if (!access) return jsonFail("trip_not_found", 404);
  const row = access.row;
  const state = parseState(row.state_json);
  if (!state) return jsonFail("state_corrupt", 500);
  const body = await readJson<{ itemId?: string } & Record<string, unknown>>(req);
  if (!body?.itemId) return jsonFail("itemId_required", 400);
  if (access.role !== "owner") delete (body as Record<string, unknown>).note;
  const item = updateItem(state, body.itemId, body);
  if (!item) return jsonFail("item_not_found", 404);
  await saveTripState(db, row, state);
  await bumpTripVersion(db, row.id);
  return jsonOk({ item });
}

/** DELETE /api/trips/:id/items?itemId=... */
export async function DELETE(req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  const db = await getD1();
  if (!db) return jsonFail("db_unavailable", 503);
  const auth = await requireProfile(db, req);
  if (!auth.profile) return auth.response;
  const profile = auth.profile;
  const access = await getTripAccess(db, id, profile);
  if (!access) return jsonFail("trip_not_found", 404);
  const row = access.row;
  const state = parseState(row.state_json);
  if (!state) return jsonFail("state_corrupt", 500);
  const itemId = searchParam(req, "itemId");
  if (!itemId) return jsonFail("itemId_required", 400);
  const ok = deleteItem(state, itemId);
  if (!ok) return jsonFail("item_not_found", 404);
  await saveTripState(db, row, state);
  await bumpTripVersion(db, row.id);
  return jsonOk({ deleted: true, itemId });
}
