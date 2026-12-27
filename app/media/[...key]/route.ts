import { isSafeMediaKey, mimeForExt } from "@/lib/media";
import { getMediaBucket } from "@/lib/server/r2";

/**
 * 공개 이미지 서빙 — R2 MEDIA_PUBLIC(travel-project-media)의 `covers/...` 객체를 읽어 준다.
 * 키는 업로드마다 새로 만들어지므로 오래 캐시(immutable)해도 안전하다.
 * 경로는 커버 폴더(`covers/<여행>/<글>/<무작위>.<확장자>`)만 허용한다.
 */

function notFound(): Response {
  return new Response("Not found", { status: 404, headers: { "Cache-Control": "public, max-age=60", "X-Content-Type-Options": "nosniff" } });
}

async function serve(key: string, headOnly: boolean, req: Request): Promise<Response> {
  if (!isSafeMediaKey(key)) return notFound();
  const bucket = await getMediaBucket();
  if (!bucket) return new Response("Media unavailable", { status: 503, headers: { "Cache-Control": "no-store" } });
  const obj = await bucket.get(key);
  if (!obj) return notFound();

  const ext = key.slice(key.lastIndexOf(".") + 1);
  const contentType = obj.httpMetadata?.contentType || mimeForExt(ext) || "application/octet-stream";
  const etag = obj.etag ? `"${String(obj.etag).replace(/"/g, "")}"` : null;
  const headers = new Headers({
    "Content-Type": contentType,
    "Cache-Control": "public, max-age=31536000, immutable",
    "X-Content-Type-Options": "nosniff",
    "Content-Disposition": "inline",
  });
  if (etag) {
    headers.set("ETag", etag);
    const inm = req.headers.get("if-none-match");
    if (inm && (inm === etag || inm === `W/${etag}`)) return new Response(null, { status: 304, headers });
  }
  if (typeof obj.size === "number") headers.set("Content-Length", String(obj.size));
  if (headOnly || !obj.body) return new Response(null, { status: 200, headers });
  return new Response(obj.body, { status: 200, headers });
}

interface Ctx {
  params: Promise<{ key: string[] }>;
}

export async function GET(req: Request, ctx: Ctx) {
  const { key } = await ctx.params;
  return serve((key ?? []).join("/"), false, req);
}

export async function HEAD(req: Request, ctx: Ctx) {
  const { key } = await ctx.params;
  return serve((key ?? []).join("/"), true, req);
}
