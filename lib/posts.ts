/** URL slug · 글 상태 도우미 (여행 slug / 블로그 글 slug) */
import { isAllowedCoverUrl } from "./media";

export function slugify(input: string, fallback = "trip"): string {
  const s = (input || "")
    .normalize("NFC")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48)
    .replace(/-+$/g, "");
  return s || fallback;
}

/**
 * 이미 쓰인 slug 면 -2, -3 … 을 붙여 겹치지 않는 slug 를 만든다.
 * makeSuffix 는 테스트에서 결정적으로 바꿀 수 있다.
 */
export function uniqueSlug(base: string, exists: (candidate: string) => boolean, makeSuffix: (n: number) => string = (n) => String(n)): string {
  const first = slugify(base);
  if (!exists(first)) return first;
  for (let n = 2; n < 1000; n++) {
    const candidate = `${first}-${makeSuffix(n)}`;
    if (!exists(candidate)) return candidate;
  }
  return `${first}-${Date.now().toString(36)}`;
}

export const POST_STATUS_LABEL: Record<"draft" | "published", string> = {
  draft: "임시저장",
  published: "공개",
};

export interface PostInput {
  title?: unknown;
  slug?: unknown;
  excerpt?: unknown;
  bodyMd?: unknown;
  coverUrl?: unknown;
  dayNo?: unknown;
  tags?: unknown;
  status?: unknown;
  affiliateDisclosure?: unknown;
}

export interface NormalizedPostFields {
  title: string;
  slug?: string;
  excerpt: string;
  bodyMd: string;
  coverUrl: string | null;
  dayNo: number | null;
  tags: string;
  status: "draft" | "published";
  affiliateDisclosure: boolean;
}

function str(v: unknown, max: number): string {
  return typeof v === "string" ? v.slice(0, max) : "";
}

/** POST/PATCH 본문 정리 — parts 가 없으면 만들지 않는다 */
export function normalizePostFields(input: PostInput, partial = false): { ok: true; value: Partial<NormalizedPostFields> } | { ok: false; error: string } {
  const out: Partial<NormalizedPostFields> = {};
  if (!partial || input.title !== undefined) {
    const title = str(input.title, 160).trim();
    if (!title) return { ok: false, error: "title_required" };
    out.title = title;
  }
  if (input.slug !== undefined) {
    const raw = str(input.slug, 80).trim();
    if (raw) out.slug = slugify(raw, "post");
  }
  if (input.excerpt !== undefined) out.excerpt = str(input.excerpt, 400).trim();
  if (input.bodyMd !== undefined) out.bodyMd = str(input.bodyMd, 60000);
  if (input.coverUrl !== undefined) {
    const url = str(input.coverUrl, 500).trim();
    // 우리 R2 커버(/media/covers/...) 또는 http(s) 주소만 허용 — javascript: 등은 null
    out.coverUrl = isAllowedCoverUrl(url) ? url : null;
  }
  if (input.dayNo !== undefined) {
    const n = Number(input.dayNo);
    out.dayNo = Number.isFinite(n) && n >= 1 ? Math.floor(n) : null;
  }
  if (input.tags !== undefined) out.tags = str(input.tags, 200).trim();
  if (input.status !== undefined) {
    if (input.status !== "draft" && input.status !== "published") return { ok: false, error: "invalid_status" };
    out.status = input.status;
  }
  if (input.affiliateDisclosure !== undefined) out.affiliateDisclosure = Boolean(input.affiliateDisclosure);
  return { ok: true, value: out };
}
