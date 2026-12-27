import { getD1 } from "@/lib/db";
import { requireProfile } from "@/lib/server/auth";
import {updateProfile} from "@/lib/server/store";
import { jsonFail, jsonOk, readJson } from "@/lib/server/route-helpers";

export const dynamic = "force-dynamic";

/** GET /api/profile — 로그인한 내 프로필 (비로그인 401) */
export async function GET(req: Request) {
  const db = await getD1();
  if (!db) return jsonFail("db_unavailable", 503);
  try {
    const auth = await requireProfile(db, req);
  if (!auth.profile) return auth.response;
  const profile = auth.profile;
    return jsonOk({ profile });
  } catch {
    return jsonFail("profile_unavailable", 503);
  }
}

/** PATCH /api/profile — 핸들·표시 이름·이메일(비공개 식별용) 설정 */
export async function PATCH(req: Request) {
  const db = await getD1();
  if (!db) return jsonFail("db_unavailable", 503);
  const body = await readJson<{ handle?: string; displayName?: string; email?: string | null }>(req);
  if (!body) return jsonFail("invalid_json", 400);
  const auth = await requireProfile(db, req);
  if (!auth.profile) return auth.response;
  const profile = auth.profile;
  const out = await updateProfile(db, profile.id, {
    handle: typeof body.handle === "string" ? body.handle : undefined,
    displayName: typeof body.displayName === "string" ? body.displayName : undefined,
    email: body.email === null || typeof body.email === "string" ? body.email : undefined,
  });
  if (!out.ok) return jsonFail(out.error, out.error === "handle_taken" ? 409 : 400);
  return jsonOk({ profile: out.profile });
}
