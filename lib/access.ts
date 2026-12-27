/**
 * 접근 정책 (2026-12-27 사용자 확정: 로그인 베이스 + 관리자 공개는 모두 열람)
 * - 비로그인(게스트): 홈, 관리자 공개 여행(여행기·동선 한 장·공개 허브), 샘플 보기, 공유 링크 열람
 * - 로그인 사용자: 자기 여행 만들기/편집, 지출·예약 관리, 자기 여행 블로그 작성, 공유 링크 관리
 * - 관리자: 위 전부 + 관리자 공개 여행 발행(모두에게 공개, 제휴 링크 부착 가능)
 * 일반 사용자의 여행 블로그에는 운영자 제휴 링크를 붙이지 않는다.
 */

export type Role = "guest" | "user" | "admin";

export interface Actor {
  role: Role;
  profileId?: string;
  email?: string | null;
}

export const GUEST: Actor = { role: "guest" };

/** 로그인 없이 볼 수 있는 경로인가 (공개 표면) */
export function isPublicPath(pathname: string): boolean {
  if (pathname === "/" || pathname === "/login" || pathname === "/sample") return true; // 샘플 읽기 전용 미리보기
  if (pathname === "/privacy" || pathname === "/terms") return true; // 정책 문서는 로그인 없이 공개
  if (pathname.startsWith("/blog")) return true; // 공개된 여행 블로그
  if (pathname.startsWith("/s/")) return true; // 공유 링크 열람
  if (pathname.startsWith("/api/auth/")) return true;
  if (pathname.startsWith("/api/geo/")) return true; // 지도 검색(캐시 경유)
  if (pathname === "/api/health" || pathname === "/robots.txt" || pathname === "/sitemap.xml" || pathname === "/llms.txt") return true;
  // 국가/도시/시리즈 공개 허브: /<country>, /<country>/<city>, /<country>/<city>/<slug>(/day/<n>)
  const seg = pathname.split("/").filter(Boolean);
  if (seg.length >= 1 && seg.length <= 5 && !["app", "api", "login"].includes(seg[0])) return true;
  return false;
}

/** 로그인이 필요한 경로인가 (내 여행 관리 표면) */
export function requiresLogin(pathname: string): boolean {
  if (pathname.startsWith("/app")) return true;
  if (pathname.startsWith("/api/trips")) return true;
  if (pathname.startsWith("/api/profile")) return true;
  if (pathname.startsWith("/api/import")) return true;
  return false;
}

export function canAccessPath(actor: Actor, pathname: string): boolean {
  if (requiresLogin(pathname)) return actor.role !== "guest";
  return isPublicPath(pathname) || actor.role !== "guest";
}

/** 관리자 공개 여행은 비로그인도 볼 수 있다. 일반 사용자 여행은 공유 링크/공개 글만. */
export function canViewTrip(
  actor: Actor,
  trip: { ownerId: string; visibility?: string | null; isOperator?: boolean | number | null; shareEnabled?: boolean },
): boolean {
  if (actor.profileId && actor.profileId === trip.ownerId) return true;
  if (trip.isOperator && trip.visibility === "public") return true; // 관리자 공개
  if (trip.visibility === "public") return true; // 사용자가 공개 발행한 글 표면
  if (trip.shareEnabled) return true; // 공유 링크 보유자
  return false;
}

/** 운영자 제휴 링크는 관리자 공개 여행에만. 사용자 블로그에는 절대 붙이지 않는다. */
export function affiliateAllowed(trip: { isOperator?: boolean | number | null; visibility?: string | null }): boolean {
  return Boolean(trip.isOperator) && trip.visibility === "public";
}

export function isAdminEmail(email: string | null | undefined, adminEmailsRaw: string | null | undefined): boolean {
  if (!email || !adminEmailsRaw) return false;
  const target = email.trim().toLowerCase();
  return adminEmailsRaw
    .split(/[,\s]+/)
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean)
    .includes(target);
}

/** 오픈 리다이렉트 방지: 내부 경로만 허용 */
export function safeNextPath(raw: string | null | undefined, fallback = "/app"): string {
  if (!raw) return fallback;
  let v = raw.trim();
  try {
    v = decodeURIComponent(v);
  } catch {
    return fallback;
  }
  if (!v.startsWith("/") || v.startsWith("//") || v.includes("\\") || /[\u0000-\u001f]/.test(v)) return fallback;
  if (v.startsWith("/login") || v.startsWith("/api/auth")) return fallback;
  return v.slice(0, 300);
}

export function loginUrlFor(nextPath: string): string {
  return `/login?next=${encodeURIComponent(safeNextPath(nextPath))}`;
}
