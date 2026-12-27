import { getD1 } from "@/lib/db";
import { requireProfile } from "@/lib/server/auth";
import {getOwnedTripRow, parseState, saveTripState} from "@/lib/server/store";
import { deleteItem, updateItem } from "@/lib/trip-mutations";
import { jsonFail, jsonOk, readJson } from "@/lib/server/route-helpers";

export const dynamic = "force-dynamic";

interface Ctx {
  params: Promise<{ id: string; itemId: string }>;
}

/** PATCH /api/trips/:id/items/:itemId */
export async function PATCH(req: Request, ctx: Ctx) {
  const { id, itemId } = await ctx.params;
  const db = await getD1();
  if (!db) return jsonFail("db_unavailable", 503);
  const auth = await requireProfile(db, req);
  if (!auth.profile) return auth.response;
  const profile = auth.profile;
  const row = await getOwnedTripRow(db, id, profile.id);
  if (!row) return jsonFail("trip_not_found", 404);
  const state = parseState(row.state_json);
  if (!state) return jsonFail("state_corrupt", 500);
  const body = (await readJson(req)) ?? {};
  const item = updateItem(state, itemId, body);
  if (!item) return jsonFail("item_not_found", 404);
  await saveTripState(db, row, state);
  return jsonOk({ item });
}

/** DELETE /api/trips/:id/items/:itemId */
export async function DELETE(req: Request, ctx: Ctx) {
  const { id, itemId } = await ctx.params;
  const db = await getD1();
  if (!db) return jsonFail("db_unavailable", 503);
  const auth = await requireProfile(db, req);
  if (!auth.profile) return auth.response;
  const profile = auth.profile;
  const row = await getOwnedTripRow(db, id, profile.id);
  if (!row) return jsonFail("trip_not_found", 404);
  const state = parseState(row.state_json);
  if (!state) return jsonFail("state_corrupt", 500);
  const ok = deleteItem(state, itemId);
  if (!ok) return jsonFail("item_not_found", 404);
  await saveTripState(db, row, state);
  return jsonOk({ deleted: true });
}
