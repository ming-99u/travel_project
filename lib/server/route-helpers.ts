import { NextResponse } from "next/server";

export function jsonOk(data: Record<string, unknown>, opts: { status?: number; setCookie?: string | null } = {}): NextResponse {
  const res = NextResponse.json({ ok: true, ...data }, { status: opts.status ?? 200 });
  res.headers.set("Cache-Control", "private, no-store");
  if (opts.setCookie) res.headers.append("Set-Cookie", opts.setCookie);
  return res;
}

export function jsonFail(error: string, status = 400, extra: Record<string, unknown> = {}): NextResponse {
  const res = NextResponse.json({ ok: false, error, ...extra }, { status });
  res.headers.set("Cache-Control", "private, no-store");
  return res;
}

export async function readJson<T = Record<string, unknown>>(req: Request): Promise<T | null> {
  try {
    const body = (await req.json()) as T;
    return body && typeof body === "object" ? body : null;
  } catch {
    return null;
  }
}

export function searchParam(req: Request, key: string): string | null {
  return new URL(req.url).searchParams.get(key);
}
