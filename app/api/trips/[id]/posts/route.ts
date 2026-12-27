import { getD1 } from "@/lib/db";
import { requireProfile } from "@/lib/server/auth";
import {createPost, getOwnedTripRow, markTripPublished, listPosts} from "@/lib/server/store";
import { normalizePostFields, type PostInput } from "@/lib/posts";
import { jsonFail, jsonOk, readJson } from "@/lib/server/route-helpers";

export const dynamic = "force-dynamic";

interface Ctx {
  params: Promise<{ id: string }>;
}

/** GET /api/trips/:id/posts — 이 여행의 블로그 글 전체(임시저장 포함, 소유자 전용) */
export async function GET(req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  const db = await getD1();
  if (!db) return jsonFail("db_unavailable", 503);
  const auth = await requireProfile(db, req);
  if (!auth.profile) return auth.response;
  const profile = auth.profile;
  const row = await getOwnedTripRow(db, id, profile.id);
  if (!row) return jsonFail("trip_not_found", 404);
  const posts = await listPosts(db, row.id);
  return jsonOk({ posts, tripSlug: row.slug });
}

/** POST /api/trips/:id/posts — 새 여행 글 (여행당 개수 제한 없음) */
export async function POST(req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  const db = await getD1();
  if (!db) return jsonFail("db_unavailable", 503);
  const auth = await requireProfile(db, req);
  if (!auth.profile) return auth.response;
  const profile = auth.profile;
  const row = await getOwnedTripRow(db, id, profile.id);
  if (!row) return jsonFail("trip_not_found", 404);
  const body = (await readJson<PostInput>(req)) ?? {};
  const parsed = normalizePostFields(body, false);
  if (!parsed.ok) return jsonFail(parsed.error, 400);
  const v = parsed.value;
  const post = await createPost(db, row.id, {
    title: v.title!,
    slug: v.slug,
    excerpt: v.excerpt ?? "",
    bodyMd: v.bodyMd ?? "",
    coverUrl: v.coverUrl ?? null,
    dayNo: v.dayNo ?? null,
    tags: v.tags ?? "",
    status: v.status ?? "draft",
    affiliateDisclosure: v.affiliateDisclosure ?? false,
  });
  if (post.status === "published") await markTripPublished(db, row.id, { isAdmin: profile.isAdmin });
  return jsonOk({ post }, { status: 201 });
}
