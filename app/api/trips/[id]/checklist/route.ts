import { getD1 } from "@/lib/db";
import { requireProfile } from "@/lib/server/auth";
import { bumpTripVersion, getTripAccess } from "@/lib/server/members";
import {parseState, saveTripState} from "@/lib/server/store";
import { addChecklistGroup, addChecklistItem, deleteChecklist, updateChecklist } from "@/lib/trip-mutations";
import { jsonFail, jsonOk, readJson, searchParam } from "@/lib/server/route-helpers";

export const dynamic = "force-dynamic";

interface Ctx {
  params: Promise<{ id: string }>;
}

/** GET /api/trips/:id/checklist — 체크리스트 묶음 + 항목 */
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
  const total = state.checklists.reduce((a, g) => a + g.items.length, 0);
  const done = state.checklists.reduce((a, g) => a + g.items.filter((i) => i.done).length, 0);
  return jsonOk({ checklists: state.checklists, progress: { total, done } });
}

/** POST /api/trips/:id/checklist — { groupTitle } 새 묶음 또는 { groupId, text } 새 항목 */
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
  const body = await readJson<{ groupId?: string; groupTitle?: string; text?: string }>(req);
  if (!body) return jsonFail("invalid_json", 400);
  if (typeof body.groupId === "string" && body.groupId && typeof body.text === "string") {
    const out = addChecklistItem(state, body.groupId, body.text);
    if (!out) return jsonFail("group_or_text_required", 400);
    await saveTripState(db, row, state);
  await bumpTripVersion(db, row.id);
    return jsonOk(out, { status: 201 });
  }
  if (typeof body.groupTitle === "string") {
    const group = addChecklistGroup(state, body.groupTitle);
    if (!group) return jsonFail("title_required", 400);
    await saveTripState(db, row, state);
  await bumpTripVersion(db, row.id);
    return jsonOk({ group }, { status: 201 });
  }
  return jsonFail("group_or_text_required", 400);
}

/** PATCH /api/trips/:id/checklist — { groupId, itemId?, title?, text?, done?, isPublic? } */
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
  const body = await readJson(req);
  if (!body) return jsonFail("invalid_json", 400);
  const ok = updateChecklist(state, body);
  if (!ok) return jsonFail("checklist_not_found", 404);
  await saveTripState(db, row, state);
  await bumpTripVersion(db, row.id);
  return jsonOk({ checklists: state.checklists });
}

/** DELETE /api/trips/:id/checklist?groupId=...&itemId=... */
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
  const groupId = searchParam(req, "groupId");
  if (!groupId) return jsonFail("groupId_required", 400);
  const ok = deleteChecklist(state, groupId, searchParam(req, "itemId"));
  if (!ok) return jsonFail("checklist_not_found", 404);
  await saveTripState(db, row, state);
  await bumpTripVersion(db, row.id);
  return jsonOk({ deleted: true });
}
