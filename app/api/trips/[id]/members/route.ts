import { getD1 } from "@/lib/db";
import { requireProfile } from "@/lib/server/auth";
import { isValidInviteEmail, normalizeEmail } from "@/lib/coedit";
import { getTripAccess, inviteMember, listMembers, revokeMember } from "@/lib/server/members";
import { getOwnedTripRow } from "@/lib/server/store";
import { jsonFail, jsonOk, readJson, searchParam } from "@/lib/server/route-helpers";

export const dynamic = "force-dynamic";

interface Ctx {
  params: Promise<{ id: string }>;
}

/** GET /api/trips/:id/members — 소유자는 이메일 포함, 편집자는 이름·상태만 */
export async function GET(req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  const db = await getD1();
  if (!db) return jsonFail("db_unavailable", 503);
  const auth = await requireProfile(db, req);
  if (!auth.profile) return auth.response;
  const access = await getTripAccess(db, id, auth.profile);
  if (!access) return jsonFail("trip_not_found", 404);
  const members = await listMembers(db, id);
  return jsonOk({
    role: access.role,
    members: members.map((m) => ({ ...m, email: access.role === "owner" ? m.email : "", isMine: normalizeEmail(m.email) === normalizeEmail(auth.profile.email) })),
  });
}

/** POST /api/trips/:id/members — 소유자가 Google 계정 이메일로 편집자 초대 */
export async function POST(req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  const db = await getD1();
  if (!db) return jsonFail("db_unavailable", 503);
  const auth = await requireProfile(db, req);
  if (!auth.profile) return auth.response;
  const row = await getOwnedTripRow(db, id, auth.profile.id);
  if (!row) return jsonFail("trip_not_found", 404);
  const body = await readJson<{ email?: string }>(req);
  const email = normalizeEmail(body?.email);
  if (!isValidInviteEmail(email)) return jsonFail("invalid_email", 400);
  const result = await inviteMember(db, row, auth.profile, email);
  if (!result.ok) return jsonFail(result.error, result.error === "invite_self" ? 400 : 503);
  return jsonOk({ member: result.member, alreadyActive: result.alreadyActive }, { status: result.alreadyActive ? 200 : 201 });
}

/** DELETE /api/trips/:id/members?memberId= — 소유자 회수 또는 편집자 본인 나가기 */
export async function DELETE(req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  const db = await getD1();
  if (!db) return jsonFail("db_unavailable", 503);
  const auth = await requireProfile(db, req);
  if (!auth.profile) return auth.response;
  const memberId = searchParam(req, "memberId");
  if (!memberId) return jsonFail("memberId_required", 400);
  const access = await getTripAccess(db, id, auth.profile);
  if (!access) return jsonFail("trip_not_found", 404);
  if (access.role !== "owner") {
    const members = await listMembers(db, id);
    const mine = members.find((m) => m.id === memberId);
    if (!mine || normalizeEmail(mine.email) !== normalizeEmail(auth.profile.email)) {
      return jsonFail("owner_only", 403);
    }
  }
  const ok = await revokeMember(db, id, memberId);
  if (!ok) return jsonFail("member_not_found", 404);
  return jsonOk({ revoked: true });
}
