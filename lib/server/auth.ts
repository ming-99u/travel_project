/**
 * 로그인 베이스 인증 (Cloudflare Workers + D1)
 * - Google OAuth (env 게이트): GOOGLE_OAUTH_CLIENT_ID / GOOGLE_OAUTH_CLIENT_SECRET
 * - 세션: HMAC 서명 쿠키 tp_session (httpOnly, 30일). 서명 키 AUTH_SECRET.
 * - 관리자: ADMIN_EMAILS(쉼표 구분)에 있는 이메일로 로그인하면 is_admin=1.
 * 비밀값은 코드에 넣지 않는다. 미설정 시 로그인만 비활성화되고 공개 페이지는 그대로 동작한다.
 */
import type { D1Database } from "@/lib/db";
import { isAdminEmail, loginUrlFor, safeNextPath, type Actor } from "@/lib/access";
import { jsonFail } from "@/lib/server/route-helpers";
import { getProfileFromRequest, newId, randomToken, readCookie, type Profile } from "@/lib/server/store";

export const AUTH_COOKIE = "tp_session";
export const OAUTH_STATE_COOKIE = "tp_oauth_state";
const SESSION_MAX_AGE = 60 * 60 * 24 * 30;

export async function getEnv(name: string): Promise<string> {
  try {
    const mod = await import("@opennextjs/cloudflare");
    const ctx = await mod.getCloudflareContext({ async: true });
    const v = (ctx?.env as Record<string, unknown> | undefined)?.[name];
    if (typeof v === "string" && v) return v;
  } catch {
    /* 로컬 개발: process.env 폴백 */
  }
  return (process.env[name] ?? "").trim();
}

export interface AuthConfig {
  googleClientId: string;
  googleClientSecret: string;
  authSecret: string;
  adminEmails: string;
  configured: boolean;
}

export async function authConfig(): Promise<AuthConfig> {
  const [googleClientId, googleClientSecret, authSecret, adminEmails] = await Promise.all([
    getEnv("GOOGLE_OAUTH_CLIENT_ID"),
    getEnv("GOOGLE_OAUTH_CLIENT_SECRET"),
    getEnv("AUTH_SECRET"),
    getEnv("ADMIN_EMAILS"),
  ]);
  return {
    googleClientId,
    googleClientSecret,
    authSecret,
    adminEmails,
    configured: Boolean(googleClientId && googleClientSecret && authSecret),
  };
}

// ── 서명 세션 토큰: base64url(payload).base64url(hmac) ──────────────────────

function b64url(bytes: Uint8Array): string {
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function b64urlDecode(s: string): Uint8Array {
  const pad = s.length % 4 === 0 ? "" : "=".repeat(4 - (s.length % 4));
  const bin = atob(s.replace(/-/g, "+").replace(/_/g, "/") + pad);
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}

async function hmac(secret: string, data: string): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(data));
  return new Uint8Array(sig);
}

export interface SessionPayload {
  uid: string;
  exp: number; // epoch seconds
}

export async function createSessionToken(secret: string, uid: string, nowSec = Math.floor(Date.now() / 1000)): Promise<string> {
  const payload: SessionPayload = { uid, exp: nowSec + SESSION_MAX_AGE };
  const body = b64url(new TextEncoder().encode(JSON.stringify(payload)));
  const sig = b64url(await hmac(secret, body));
  return `${body}.${sig}`;
}

export async function verifySessionToken(
  secret: string,
  token: string | null | undefined,
  nowSec = Math.floor(Date.now() / 1000),
): Promise<SessionPayload | null> {
  if (!secret || !token) return null;
  const [body, sig, extra] = token.split(".");
  if (!body || !sig || extra) return null;
  const expected = b64url(await hmac(secret, body));
  if (expected.length !== sig.length) return null;
  let diff = 0;
  for (let i = 0; i < expected.length; i++) diff |= expected.charCodeAt(i) ^ sig.charCodeAt(i);
  if (diff !== 0) return null;
  try {
    const payload = JSON.parse(new TextDecoder().decode(b64urlDecode(body))) as SessionPayload;
    if (!payload.uid || typeof payload.exp !== "number" || payload.exp <= nowSec) return null;
    return payload;
  } catch {
    return null;
  }
}

function cookieAttrs(req: Request, maxAge: number): string {
  const secure = new URL(req.url).protocol === "https:" ? "; Secure" : "";
  return `Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure}`;
}

export function sessionCookie(req: Request, token: string): string {
  return `${AUTH_COOKIE}=${encodeURIComponent(token)}; ${cookieAttrs(req, SESSION_MAX_AGE)}`;
}

export function clearSessionCookie(req: Request): string {
  return `${AUTH_COOKIE}=; ${cookieAttrs(req, 0)}`;
}

export function oauthStateCookie(req: Request, value: string): string {
  return `${OAUTH_STATE_COOKIE}=${encodeURIComponent(value)}; ${cookieAttrs(req, 600)}`;
}

export function clearOauthStateCookie(req: Request): string {
  return `${OAUTH_STATE_COOKIE}=; ${cookieAttrs(req, 0)}`;
}

// ── 현재 사용자 ───────────────────────────────────────────────────────────────

export async function getSessionProfile(db: D1Database, req: Request): Promise<Profile | null> {
  const cfg = await authConfig();
  const payload = await verifySessionToken(cfg.authSecret, readCookie(req, AUTH_COOKIE));
  if (!payload) return null;
  const row = await db.prepare("SELECT * FROM tp_profiles WHERE id = ?").bind(payload.uid).first();
  if (!row) return null;
  const r = row as Record<string, unknown>;
  return {
    id: String(r.id),
    handle: String(r.handle),
    displayName: String(r.display_name ?? ""),
    email: (r.email as string | null) ?? null,
    isAdmin: Number(r.is_admin ?? 0) === 1 || isAdminEmail((r.email as string | null) ?? null, cfg.adminEmails),
    avatarUrl: (r.avatar_url as string | null) ?? null,
    createdAt: String(r.created_at ?? ""),
    updatedAt: String(r.updated_at ?? ""),
  };
}

export function actorOf(profile: Profile | null): Actor {
  if (!profile) return { role: "guest" };
  return { role: profile.isAdmin ? "admin" : "user", profileId: profile.id, email: profile.email };
}

/** 보호 API용: 로그인 안 했으면 401 응답을 돌려준다. */
export async function requireProfile(
  db: D1Database,
  req: Request,
): Promise<{ profile: Profile; response: null } | { profile: null; response: Response }> {
  const profile = await getSessionProfile(db, req);
  if (profile) return { profile, response: null };
  const next = new URL(req.url).pathname;
  return {
    profile: null,
    response: jsonFail("login_required", 401, { loginUrl: loginUrlFor(next.startsWith("/api/") ? "/app" : next) }),
  };
}

// ── Google 계정 연결 ──────────────────────────────────────────────────────────

export interface GoogleUser {
  sub: string;
  email: string;
  emailVerified: boolean;
  name: string;
  picture: string | null;
}

/**
 * Google 사용자를 프로필에 연결한다.
 * - google_sub 일치 → 그 프로필
 * - 이메일 일치 → 그 프로필에 연결
 * - 기존 게스트 쿠키 프로필이 있으면 그 행을 승계(여행 유지)하며 계정 정보 기록
 * - 없으면 새 프로필
 */
export async function upsertGoogleProfile(db: D1Database, req: Request, user: GoogleUser, cfg: AuthConfig): Promise<Profile> {
  const admin = isAdminEmail(user.email, cfg.adminEmails) ? 1 : 0;
  let row = (await db.prepare("SELECT * FROM tp_profiles WHERE google_sub = ?").bind(user.sub).first()) as Record<string, unknown> | null;
  if (!row && user.email) {
    row = (await db.prepare("SELECT * FROM tp_profiles WHERE email = ?").bind(user.email).first()) as Record<string, unknown> | null;
  }
  if (!row) {
    const guest = await getProfileFromRequest(db, req); // 기존 게스트 여행 승계
    if (guest) row = (await db.prepare("SELECT * FROM tp_profiles WHERE id = ?").bind(guest.id).first()) as Record<string, unknown> | null;
  }

  if (row) {
    const id = String(row.id);
    const displayName = String(row.display_name ?? "") && row.display_name !== "게스트" ? String(row.display_name) : user.name || String(row.display_name ?? "");
    await db
      .prepare(
        "UPDATE tp_profiles SET google_sub = ?, email = ?, display_name = ?, avatar_url = ?, is_admin = MAX(is_admin, ?), updated_at = datetime('now') WHERE id = ?",
      )
      .bind(user.sub, user.email || null, displayName.slice(0, 40), user.picture, admin, id)
      .run();
  } else {
    const id = newId("u");
    const base = (user.email.split("@")[0] || "traveler").toLowerCase().replace(/[^a-z0-9-]/g, "-").replace(/^-+|-+$/g, "").slice(0, 24) || "traveler";
    let handle = base.length >= 3 ? base : `${base}-trip`;
    for (let i = 0; i < 6; i++) {
      const clash = await db.prepare("SELECT 1 AS x FROM tp_profiles WHERE handle = ?").bind(handle).first();
      if (!clash) break;
      handle = `${base}-${randomToken(2)}`.slice(0, 30);
    }
    await db
      .prepare("INSERT INTO tp_profiles (id, handle, display_name, email, google_sub, avatar_url, is_admin) VALUES (?, ?, ?, ?, ?, ?, ?)")
      .bind(id, handle, (user.name || "").slice(0, 40), user.email || null, user.sub, user.picture, admin)
      .run();
    row = (await db.prepare("SELECT * FROM tp_profiles WHERE id = ?").bind(id).first()) as Record<string, unknown>;
  }

  const profile = await getSessionProfileById(db, String(row.id), cfg);
  if (!profile) throw new Error("profile_upsert_failed");
  return profile;
}

async function getSessionProfileById(db: D1Database, id: string, cfg: AuthConfig): Promise<Profile | null> {
  const row = (await db.prepare("SELECT * FROM tp_profiles WHERE id = ?").bind(id).first()) as Record<string, unknown> | null;
  if (!row) return null;
  return {
    id: String(row.id),
    handle: String(row.handle),
    displayName: String(row.display_name ?? ""),
    email: (row.email as string | null) ?? null,
    isAdmin: Number(row.is_admin ?? 0) === 1 || isAdminEmail((row.email as string | null) ?? null, cfg.adminEmails),
    avatarUrl: (row.avatar_url as string | null) ?? null,
    createdAt: String(row.created_at ?? ""),
    updatedAt: String(row.updated_at ?? ""),
  };
}

export { safeNextPath };
