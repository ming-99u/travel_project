import { NextResponse } from "next/server";
import { clearSessionCookie } from "@/lib/server/auth";

export const dynamic = "force-dynamic";

/** POST /api/auth/logout — 세션 쿠키 제거 후 홈으로 */
export async function POST(req: Request) {
  const res = NextResponse.redirect(new URL("/", req.url), 303);
  res.headers.append("Set-Cookie", clearSessionCookie(req));
  return res;
}
