import { getD1 } from "@/lib/db";
import { requireProfile } from "@/lib/server/auth";
import { bumpTripVersion, getTripAccess } from "@/lib/server/members";
import {parseState, saveTripState} from "@/lib/server/store";
import { addExpense, deleteExpense, updateExpense } from "@/lib/trip-mutations";
import { summarizeBudget } from "@/lib/budget";
import { jsonFail, jsonOk, readJson, searchParam } from "@/lib/server/route-helpers";

export const dynamic = "force-dynamic";

interface Ctx {
  params: Promise<{ id: string }>;
}

/** GET /api/trips/:id/expenses — 지출 목록 + 비용 요약(카테고리·일차·결제자·인원별 N빵·결제 여부) */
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
  return jsonOk({ expenses: state.expenses, budget: state.budget, fx: state.fx, summary: summarizeBudget(state) });
}

/** POST /api/trips/:id/expenses */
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
  const expense = addExpense(state, body);
  if (!expense) return jsonFail("amount_required", 400);
  await saveTripState(db, row, state);
  await bumpTripVersion(db, row.id);
  return jsonOk({ expense, summary: summarizeBudget(state) }, { status: 201 });
}

/** PATCH /api/trips/:id/expenses — { expenseId, ...patch } (paid 토글 포함) */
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
  const body = await readJson<{ expenseId?: string } & Record<string, unknown>>(req);
  if (!body?.expenseId) return jsonFail("expenseId_required", 400);
  const expense = updateExpense(state, body.expenseId, body);
  if (!expense) return jsonFail("expense_not_found", 404);
  await saveTripState(db, row, state);
  await bumpTripVersion(db, row.id);
  return jsonOk({ expense, summary: summarizeBudget(state) });
}

/** DELETE /api/trips/:id/expenses?expenseId=... */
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
  const expenseId = searchParam(req, "expenseId");
  if (!expenseId) return jsonFail("expenseId_required", 400);
  const ok = deleteExpense(state, expenseId);
  if (!ok) return jsonFail("expense_not_found", 404);
  await saveTripState(db, row, state);
  await bumpTripVersion(db, row.id);
  return jsonOk({ deleted: true, summary: summarizeBudget(state) });
}
