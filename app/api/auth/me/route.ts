import { getD1 } from "@/lib/db";
import { actorOf, authConfig, getSessionProfile } from "@/lib/server/auth";
import { jsonOk } from "@/lib/server/route-helpers";

export const dynamic = "force-dynamic";

/** GET /api/auth/me — 현재 로그인 상태 (게스트도 200) */
export async function GET(req: Request) {
  const cfg = await authConfig();
  const db = await getD1();
  const profile = db ? await getSessionProfile(db, req) : null;
  return jsonOk({
    configured: cfg.configured,
    actor: actorOf(profile),
    profile: profile
      ? { id: profile.id, handle: profile.handle, displayName: profile.displayName, email: profile.email, isAdmin: profile.isAdmin, avatarUrl: profile.avatarUrl }
      : null,
  });
}
