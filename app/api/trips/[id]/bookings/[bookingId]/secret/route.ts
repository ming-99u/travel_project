import { getD1 } from "@/lib/db";
import { requireProfile } from "@/lib/server/auth";
import {getOwnedTripRow, parseState} from "@/lib/server/store";
import { jsonFail, jsonOk, readJson } from "@/lib/server/route-helpers";

export const dynamic = "force-dynamic";

interface Ctx {
  params: Promise<{ id: string; bookingId: string }>;
}

const SECRET_KEYS = ["pnr", "confirmationNo", "checkinCode", "passengerNames", "phone", "notes"] as const;

function cleanSecret(input: Record<string, unknown>): Record<string, string> {
  const out: Record<string, string> = {};
  for (const k of SECRET_KEYS) out[k] = typeof input[k] === "string" ? (input[k] as string).slice(0, 300) : "";
  return out;
}

/** GET /api/trips/:id/bookings/:bookingId/secret — 소유자만 (예약 민감정보 · 공개/공유 경로에서 절대 조회하지 않음) */
export async function GET(req: Request, ctx: Ctx) {
  const { id, bookingId } = await ctx.params;
  const db = await getD1();
  if (!db) return jsonFail("db_unavailable", 503);
  const auth = await requireProfile(db, req);
  if (!auth.profile) return auth.response;
  const profile = auth.profile;
  const row = await getOwnedTripRow(db, id, profile.id);
  if (!row) return jsonFail("trip_not_found", 404);
  const r = await db.prepare("SELECT payload_json FROM tp_booking_secrets WHERE trip_id = ? AND booking_id = ?").bind(row.id, bookingId).first();
  let secret: Record<string, string> = cleanSecret({});
  if (r) {
    try {
      secret = cleanSecret(JSON.parse(String(r.payload_json)));
    } catch {
      /* ignore */
    }
  }
  return jsonOk({ bookingId, secret });
}

/** PUT /api/trips/:id/bookings/:bookingId/secret — 민감정보는 별도 테이블(tp_booking_secrets)에만 저장 */
export async function PUT(req: Request, ctx: Ctx) {
  const { id, bookingId } = await ctx.params;
  const db = await getD1();
  if (!db) return jsonFail("db_unavailable", 503);
  const auth = await requireProfile(db, req);
  if (!auth.profile) return auth.response;
  const profile = auth.profile;
  const row = await getOwnedTripRow(db, id, profile.id);
  if (!row) return jsonFail("trip_not_found", 404);
  const state = parseState(row.state_json);
  if (!state) return jsonFail("state_corrupt", 500);
  if (!state.bookings.some((b) => b.id === bookingId)) return jsonFail("booking_not_found", 404);
  const body = await readJson(req);
  if (!body) return jsonFail("invalid_json", 400);
  const secret = cleanSecret(body);
  await db
    .prepare(
      `INSERT INTO tp_booking_secrets (trip_id, booking_id, payload_json, updated_at) VALUES (?, ?, ?, datetime('now'))
       ON CONFLICT(trip_id, booking_id) DO UPDATE SET payload_json = excluded.payload_json, updated_at = datetime('now')`,
    )
    .bind(row.id, bookingId, JSON.stringify(secret))
    .run();
  return jsonOk({ bookingId, saved: true });
}

/** DELETE /api/trips/:id/bookings/:bookingId/secret */
export async function DELETE(req: Request, ctx: Ctx) {
  const { id, bookingId } = await ctx.params;
  const db = await getD1();
  if (!db) return jsonFail("db_unavailable", 503);
  const auth = await requireProfile(db, req);
  if (!auth.profile) return auth.response;
  const profile = auth.profile;
  const row = await getOwnedTripRow(db, id, profile.id);
  if (!row) return jsonFail("trip_not_found", 404);
  await db.prepare("DELETE FROM tp_booking_secrets WHERE trip_id = ? AND booking_id = ?").bind(row.id, bookingId).run();
  return jsonOk({ deleted: true });
}
