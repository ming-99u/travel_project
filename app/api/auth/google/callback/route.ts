import { NextResponse } from "next/server";
import { safeNextPath } from "@/lib/access";
import { getD1 } from "@/lib/db";
import {
  authConfig,
  clearOauthStateCookie,
  createSessionToken,
  OAUTH_STATE_COOKIE,
  sessionCookie,
  upsertGoogleProfile,
  type GoogleUser,
} from "@/lib/server/auth";
import { readCookie } from "@/lib/server/store";

export const dynamic = "force-dynamic";

/** GET /api/auth/google/callback — 코드 교환 후 서명 세션 쿠키 발급 */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const state = url.searchParams.get("state") ?? "";
  // 실패해도 원래 가려던 곳(next)을 잃지 않게 state에서 먼저 꺼낸다 (safeNextPath가 내부 경로만 허용)
  const next = safeNextPath(Buffer.from(state.split(".")[1] ?? "", "base64url").toString("utf8"));
  const fail = (error: string) =>
    NextResponse.redirect(new URL(`/login?error=${error}&next=${encodeURIComponent(next)}`, url.origin));
  const cfg = await authConfig();
  if (!cfg.configured) return fail("not_configured");

  const code = url.searchParams.get("code");
  const savedState = readCookie(req, OAUTH_STATE_COOKIE) ?? "";
  if (!code || !state || state !== savedState) return fail("invalid_state");

  const db = await getD1();
  if (!db) return fail("db_unavailable");

  try {
    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: cfg.googleClientId,
        client_secret: cfg.googleClientSecret,
        redirect_uri: `${url.origin}/api/auth/google/callback`,
        grant_type: "authorization_code",
      }),
    });
    if (!tokenRes.ok) return fail("token_exchange_failed");
    const token = (await tokenRes.json()) as { access_token?: string };
    if (!token.access_token) return fail("token_exchange_failed");

    const infoRes = await fetch("https://openidconnect.googleapis.com/v1/userinfo", {
      headers: { authorization: `Bearer ${token.access_token}` },
    });
    if (!infoRes.ok) return fail("userinfo_failed");
    const info = (await infoRes.json()) as {
      sub?: string;
      email?: string;
      email_verified?: boolean;
      name?: string;
      picture?: string;
    };
    if (!info.sub || !info.email || info.email_verified === false) return fail("email_unverified");

    const user: GoogleUser = {
      sub: info.sub,
      email: info.email.toLowerCase(),
      emailVerified: true,
      name: info.name ?? "",
      picture: info.picture ?? null,
    };
    const profile = await upsertGoogleProfile(db, req, user, cfg);
    const session = await createSessionToken(cfg.authSecret, profile.id);
    const res = NextResponse.redirect(new URL(next, url.origin));
    res.headers.append("Set-Cookie", sessionCookie(req, session));
    res.headers.append("Set-Cookie", clearOauthStateCookie(req));
    return res;
  } catch {
    return fail("login_failed");
  }
}
