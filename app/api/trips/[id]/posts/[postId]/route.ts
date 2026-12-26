import { getD1 } from "@/lib/db";
import { deletePost, ensureProfile, getOwnedTripRow, getPost, updatePost } from "@/lib/server/store";
import { normalizePostFields, type PostInput } from "@/lib/posts";
import { jsonFail, jsonOk, readJson } from "@/lib/server/route-helpers";

export const dynamic = "force-dynamic";

interface Ctx {
  params: Promise<{ id: string; postId: string }>;
}

/** GET /api/trips/:id/posts/:postId */
export async function GET(req: Request, ctx: Ctx) {
  const { id, postId } = await ctx.params;
  const db = await getD1();
  if (!db) return jsonFail("db_unavailable", 503);
  const { profile } = await ensureProfile(db, req);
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
  const { profile } = await ensureProfile(db, req);
  const row = await getOwnedTripRow(db, id, profile.id);
  if (!row) return jsonFail("trip_not_found", 404);
  const body = (await readJson<PostInput>(req)) ?? {};
  const parsed = normalizePostFields(body, true);
  if (!parsed.ok) return jsonFail(parsed.error, 400);
  const out = await updatePost(db, row.id, postId, parsed.value);
  if (!out.ok) return jsonFail(out.error, 404);
  return jsonOk({ post: out.post });
}

/** DELETE /api/trips/:id/posts/:postId */
export async function DELETE(req: Request, ctx: Ctx) {
  const { id, postId } = await ctx.params;
  const db = await getD1();
  if (!db) return jsonFail("db_unavailable", 503);
  const { profile } = await ensureProfile(db, req);
  const row = await getOwnedTripRow(db, id, profile.id);
  if (!row) return jsonFail("trip_not_found", 404);
  const ok = await deletePost(db, row.id, postId);
  if (!ok) return jsonFail("post_not_found", 404);
  return jsonOk({ deleted: true });
}
