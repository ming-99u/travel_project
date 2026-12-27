import { getD1 } from "@/lib/db";
import { requireProfile } from "@/lib/server/auth";
import {activateOption, cloneOption, deleteOption, getOwnedTripRow, listOptions, parseState} from "@/lib/server/store";
import { jsonFail, jsonOk, readJson, searchParam } from "@/lib/server/route-helpers";

export const dynamic = "force-dynamic";

interface Ctx {
  params: Promise<{ id: string }>;
}

/** GET /api/trips/:id/options — 안(Option) 목록 + 요약 */
export async function GET(req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  const db = await getD1();
  if (!db) return jsonFail("db_unavailable", 503);
  const auth = await requireProfile(db, req);
  if (!auth.profile) return auth.response;
  const profile = auth.profile;
  const row = await getOwnedTripRow(db, id, profile.id);
  if (!row) return jsonFail("trip_not_found", 404);
  return jsonOk({ options: await listOptions(db, row.id) });
}

/** POST /api/trips/:id/options — 현재 안 복제(새 안) */
export async function POST(req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  const db = await getD1();
  if (!db) return jsonFail("db_unavailable", 503);
  const auth = await requireProfile(db, req);
  if (!auth.profile) return auth.response;
  const profile = auth.profile;
  const row = await getOwnedTripRow(db, id, profile.id);
  if (!row) return jsonFail("trip_not_found", 404);
  const out = await cloneOption(db, row);
  if (!out) return jsonFail("no_option_to_clone", 400);
  return jsonOk({ ...out, options: await listOptions(db, row.id) }, { status: 201 });
}

/** PATCH /api/trips/:id/options — { optionId } 그 안으로 전환 */
export async function PATCH(req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  const db = await getD1();
  if (!db) return jsonFail("db_unavailable", 503);
  const auth = await requireProfile(db, req);
  if (!auth.profile) return auth.response;
  const profile = auth.profile;
  const row = await getOwnedTripRow(db, id, profile.id);
  if (!row) return jsonFail("trip_not_found", 404);
  const body = await readJson<{ optionId?: string }>(req);
  if (!body?.optionId) return jsonFail("optionId_required", 400);
  const ok = await activateOption(db, row, body.optionId);
  if (!ok) return jsonFail("option_not_found", 404);
  const fresh = await getOwnedTripRow(db, id, profile.id);
  const state = fresh ? parseState(fresh.state_json) : null;
  return jsonOk({ state, options: await listOptions(db, row.id) });
}

/** DELETE /api/trips/:id/options?optionId=... (활성 안은 삭제 불가) */
export async function DELETE(req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  const db = await getD1();
  if (!db) return jsonFail("db_unavailable", 503);
  const auth = await requireProfile(db, req);
  if (!auth.profile) return auth.response;
  const profile = auth.profile;
  const row = await getOwnedTripRow(db, id, profile.id);
  if (!row) return jsonFail("trip_not_found", 404);
  const optionId = searchParam(req, "optionId");
  if (!optionId) return jsonFail("optionId_required", 400);
  const out = await deleteOption(db, row, optionId);
  if (!out.ok) return jsonFail(out.error ?? "delete_failed", out.error === "option_not_found" ? 404 : 400);
  return jsonOk({ deleted: true, options: await listOptions(db, row.id) });
}
