import { getD1 } from "@/lib/db";
import { requireProfile } from "@/lib/server/auth";
import { bumpTripVersion, getTripAccess } from "@/lib/server/members";
import {parseState, saveTripState} from "@/lib/server/store";
import { addBooking, deleteBooking, updateBooking } from "@/lib/trip-mutations";
import { jsonFail, jsonOk, readJson, searchParam } from "@/lib/server/route-helpers";

export const dynamic = "force-dynamic";

interface Ctx {
  params: Promise<{ id: string }>;
}

/** GET /api/trips/:id/bookings — 예약 목록(비민감 필드만). ?secrets=1 이면 내 예약 비밀값도 같이(소유자 전용) */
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
  let secrets: Record<string, unknown> | undefined;
  if (searchParam(req, "secrets") === "1" && access.role === "owner") {
    secrets = {};
    const res = await db.prepare("SELECT booking_id, payload_json FROM tp_booking_secrets WHERE trip_id = ?").bind(row.id).all();
    for (const r of res.results ?? []) {
      try {
        secrets[String(r.booking_id)] = JSON.parse(String(r.payload_json));
      } catch {
        /* 손상된 행은 무시 */
      }
    }
  }
  const bookings = access.role === "owner" ? state.bookings : state.bookings.map((b) => ({ ...b, notePrivate: "" }));
  return jsonOk({ bookings, ...(secrets ? { secrets } : {}) });
}

/** POST /api/trips/:id/bookings */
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
  if (access.role !== "owner") delete (body as Record<string, unknown>).notePrivate;
  const booking = addBooking(state, body);
  if (!booking) return jsonFail("name_required", 400);
  await saveTripState(db, row, state);
  await bumpTripVersion(db, row.id);
  return jsonOk({ booking }, { status: 201 });
}

/** PATCH /api/trips/:id/bookings — { bookingId, ...patch } */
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
  const body = await readJson<{ bookingId?: string } & Record<string, unknown>>(req);
  if (!body?.bookingId) return jsonFail("bookingId_required", 400);
  if (access.role !== "owner") delete (body as Record<string, unknown>).notePrivate;
  const booking = updateBooking(state, body.bookingId, body);
  if (!booking) return jsonFail("booking_not_found", 404);
  await saveTripState(db, row, state);
  await bumpTripVersion(db, row.id);
  return jsonOk({ booking });
}

/** DELETE /api/trips/:id/bookings?bookingId=... (민감정보 행도 함께 삭제) */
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
  const bookingId = searchParam(req, "bookingId");
  if (!bookingId) return jsonFail("bookingId_required", 400);
  const ok = deleteBooking(state, bookingId);
  if (!ok) return jsonFail("booking_not_found", 404);
  await saveTripState(db, row, state);
  await bumpTripVersion(db, row.id);
  if (access.role === "owner") await db.prepare("DELETE FROM tp_booking_secrets WHERE trip_id = ? AND booking_id = ?").bind(row.id, bookingId).run();
  return jsonOk({ deleted: true });
}
