import { getD1 } from "@/lib/db";
import { requireProfile } from "@/lib/server/auth";
import {deletePost, getOwnedTripRow, markTripPublished, getPost, updatePost} from "@/lib/server/store";
import { deleteMediaObjectBestEffort } from "@/lib/server/r2";
import { normalizePostFields, type PostInput } from "@/lib/posts";
import { jsonFail, jsonOk, readJson } from "@/lib/server/route-helpers";
import { coverKeyFromUrl } from "@/lib/media";

export const dynamic = "force-dynamic";

interface Ctx {
  params: Promise<{ id: string; postId: string }>;
}

/** GET /api/trips/:id/posts/:postId */
export async function GET(req: Request, ctx: Ctx) {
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
  return jsonOk({ post, tripSlug: row.slug });
}

/** PATCH /api/trips/:id/posts/:postId — 부분 수정(임시저장 ↔ 공개 전환 포함) */
export async function PATCH(req: Request, ctx: Ctx) {
  const { id, postId } = await ctx.params;
  const db = await getD1();
  if (!db) return jsonFail("db_unavailable", 503);
  const auth = await requireProfile(db, req);
  if (!auth.profile) return auth.response;
  const profile = auth.profile;
  const row = await getOwnedTripRow(db, id, profile.id);
  if (!row) return jsonFail("trip_not_found", 404);
  const before = await getPost(db, row.id, postId);
  if (!before) return jsonFail("post_not_found", 404);
  const body = (await readJson<PostInput>(req)) ?? {};
  const parsed = normalizePostFields(body, true);
  if (!parsed.ok) return jsonFail(parsed.error, 400);
  const out = await updatePost(db, row.id, postId, parsed.value);
  if (!out.ok) return jsonFail(out.error, 404);
  if (out.post.status === "published") await markTripPublished(db, row.id, { isAdmin: profile.isAdmin });
  // coverUrl 이 바뀌었으면 예전 R2 커버 객체를 정리(실패해도 응답은 성공)
  if (parsed.value.coverUrl !== undefined && parsed.value.coverUrl !== before.coverUrl) {
    const oldKey = coverKeyFromUrl(before.coverUrl);
    if (oldKey && oldKey !== coverKeyFromUrl(out.post.coverUrl)) await deleteMediaObjectBestEffort(oldKey);
  }
  return jsonOk({ post: out.post });
}

/** DELETE /api/trips/:id/posts/:postId — 글 삭제 + R2 커버 고아 객체 정리(정리가 실패해도 삭제는 성공) */
export async function DELETE(req: Request, ctx: Ctx) {
  const { id, postId } = await ctx.params;
  const db = await getD1();
  if (!db) return jsonFail("db_unavailable", 503);
  const auth = await requireProfile(db, req);
  if (!auth.profile) return auth.response;
  const profile = auth.profile;
  const row = await getOwnedTripRow(db, id, profile.id);
  if (!row) return jsonFail("trip_not_found", 404);
  const before = await getPost(db, row.id, postId);
  const ok = await deletePost(db, row.id, postId);
  if (!ok) return jsonFail("post_not_found", 404);
  const coverKey = coverKeyFromUrl(before?.coverUrl);
  if (coverKey) await deleteMediaObjectBestEffort(coverKey);
  return jsonOk({ deleted: true });
}
