import { NextResponse } from "next/server";
import { safeNextPath } from "@/lib/access";
import { authConfig, oauthStateCookie } from "@/lib/server/auth";
import { randomToken } from "@/lib/server/store";

export const dynamic = "force-dynamic";

/** GET /api/auth/google?next=/app — Google 로그인 시작 */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const next = safeNextPath(url.searchParams.get("next"));
  const cfg = await authConfig();
  if (!cfg.configured) {
    return NextResponse.redirect(new URL(`/login?error=not_configured&next=${encodeURIComponent(next)}`, url.origin));
  }
  const state = `${randomToken(16)}.${Buffer.from(next).toString("base64url")}`;
  const params = new URLSearchParams({
    client_id: cfg.googleClientId,
    redirect_uri: `${url.origin}/api/auth/google/callback`,
    response_type: "code",
    scope: "openid email profile",
    state,
    prompt: "select_account",
  });
  const res = NextResponse.redirect(`https://accounts.google.com/o/oauth2/v2/auth?${params}`);
  res.headers.append("Set-Cookie", oauthStateCookie(req, state));
  return res;
}
