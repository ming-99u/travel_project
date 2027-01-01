import { getD1 } from "@/lib/db";
import { requireProfile } from "@/lib/server/auth";
import { listPendingInvites, respondInvite } from "@/lib/server/members";
import { jsonFail, jsonOk, readJson } from "@/lib/server/route-helpers";

export const dynamic = "force-dynamic";

/** GET /api/invites — 내 Google 계정 이메일로 온 공동 편집 초대 대기 목록 */
export async function GET(req: Request) {
  const db = await getD1();
  if (!db) return jsonFail("db_unavailable", 503);
  const auth = await requireProfile(db, req);
  if (!auth.profile) return auth.response;
  return jsonOk({ invites: await listPendingInvites(db, auth.profile) });
}

/** POST /api/invites — { inviteId, accept } 초대받은 계정만 수락/거절 */
export async function POST(req: Request) {
  const db = await getD1();
  if (!db) return jsonFail("db_unavailable", 503);
  const auth = await requireProfile(db, req);
  if (!auth.profile) return auth.response;
  const body = await readJson<{ inviteId?: string; accept?: boolean }>(req);
  if (!body?.inviteId) return jsonFail("inviteId_required", 400);
  const result = await respondInvite(db, auth.profile, body.inviteId, body.accept !== false);
  if (!result.ok) return jsonFail(result.error, result.error === "invite_email_mismatch" ? 403 : 404);
  return jsonOk({ tripId: result.tripId, status: result.status });
}
