import { getD1 } from "@/lib/db";
import { requireProfile } from "@/lib/server/auth";
import {getOwnedTripRow, getPost, updatePost} from "@/lib/server/store";
import { getMediaBucket, deleteMediaObjectBestEffort } from "@/lib/server/r2";
import { jsonFail, jsonOk } from "@/lib/server/route-helpers";
import { buildMediaUrl, coverKeyFromUrl, makeCoverKey, sniffImageMime, MAX_COVER_UPLOAD_BYTES } from "@/lib/media";

export const dynamic = "force-dynamic";

interface Ctx {
  params: Promise<{ id: string; postId: string }>;
}

function randomHex(bytes = 12): string {
  const arr = new Uint8Array(bytes);
  crypto.getRandomValues(arr);
  return Array.from(arr, (b) => b.toString(16).padStart(2, "0")).join("");
}

/**
 * POST /api/trips/:id/posts/:postId/cover — 커버 이미지 업로드 (multipart/form-data, field `file`)
 * 브라우저가 1600px 이하 WebP(EXIF 제거)로 줄여 보낸다. 서버는 소유자·크기(5MB)·매직바이트(MIME)를 확인하고
 * R2 MEDIA_PUBLIC 에 저장한 뒤 글의 cover_url 을 `/media/covers/...` 로 바꾼다. 예전 커버는 정리(실패해도 무시).
 */
export async function POST(req: Request, ctx: Ctx) {
  const { id, postId } = await ctx.params;
  const db = await getD1();
  if (!db) return jsonFail("db_unavailable", 503);
  const auth = await requireProfile(db, req);
  if (!auth.profile) return auth.response;
  const profile = auth.profile;
  const row = await getOwnedTripRow(db, id, profile.id);
  if (!row) return jsonFail("trip_not_found", 404);
  const post = await getPost(db, row.id, postId);
  if (!post) return jsonFail("post_not_found", 404);

  const declaredLen = Number(req.headers.get("content-length") || 0);
  if (Number.isFinite(declaredLen) && declaredLen > MAX_COVER_UPLOAD_BYTES + 128 * 1024) {
    return jsonFail("file_too_large", 413, { maxBytes: MAX_COVER_UPLOAD_BYTES });
  }

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return jsonFail("file_required", 400);
  }
  const file = form.get("file");
  if (!file || typeof file === "string") return jsonFail("file_required", 400);
  const blob = file as Blob;
  if (!blob.size) return jsonFail("file_required", 400);
  if (blob.size > MAX_COVER_UPLOAD_BYTES) return jsonFail("file_too_large", 413, { maxBytes: MAX_COVER_UPLOAD_BYTES });

  const bytes = new Uint8Array(await blob.arrayBuffer());
  const mime = sniffImageMime(bytes);
  if (!mime) return jsonFail("invalid_type", 415);

  const bucket = await getMediaBucket();
  if (!bucket) return jsonFail("media_unavailable", 503);

  const key = makeCoverKey(row.id, post.id, mime, randomHex(12));
  try {
    await bucket.put(key, bytes, {
      httpMetadata: { contentType: mime, cacheControl: "public, max-age=31536000, immutable" },
      customMetadata: { tripId: row.id, postId: post.id },
    });
  } catch {
    return jsonFail("upload_failed", 502);
  }

  const out = await updatePost(db, row.id, postId, { coverUrl: buildMediaUrl(key) });
  if (!out.ok) {
    // 글이 사라졌다면 방금 올린 객체를 남기지 않는다
    await deleteMediaObjectBestEffort(key);
    return jsonFail(out.error, 404);
  }

  const oldKey = coverKeyFromUrl(post.coverUrl);
  if (oldKey && oldKey !== key) await deleteMediaObjectBestEffort(oldKey);

  return jsonOk({ post: out.post, coverUrl: out.post.coverUrl });
}

/** DELETE /api/trips/:id/posts/:postId/cover — 커버 이미지 삭제(글의 cover_url 비우고 R2 객체도 정리) */
export async function DELETE(req: Request, ctx: Ctx) {
  const { id, postId } = await ctx.params;
  const db = await getD1();
  if (!db) return jsonFail("db_unavailable", 503);
  const auth = await requireProfile(db, req);
  if (!auth.profile) return auth.response;
  const profile = auth.profile;
  const row = await getOwnedTripRow(db, id, profile.id);
  if (!row) return jsonFail("trip_not_found", 404);
  const post = await getPost(db, row.id, postId);
  if (!post) return jsonFail("post_not_found", 404);

  const out = await updatePost(db, row.id, postId, { coverUrl: null });
  if (!out.ok) return jsonFail(out.error, 404);
  await deleteMediaObjectBestEffort(coverKeyFromUrl(post.coverUrl));
  return jsonOk({ post: out.post });
}
