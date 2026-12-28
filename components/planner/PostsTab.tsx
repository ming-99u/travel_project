"use client";

import { useCallback, useEffect, useState } from "react";
import type { TripPost } from "@/lib/types";
import { POST_STATUS_LABEL } from "@/lib/posts";
import CoverUploader, { type PickedCover } from "@/components/planner/CoverUploader";

interface Props {
  tripId: string;
  tripSlug: string;
  dayCount: number;
  onCountChange?: (n: number) => void;
}

interface Draft {
  id: string | null;
  title: string;
  slug: string;
  excerpt: string;
  bodyMd: string;
  coverUrl: string | null;
  dayNo: string;
  tags: string;
  status: "draft" | "published";
  affiliateDisclosure: boolean;
}

const EMPTY_DRAFT: Draft = { id: null, title: "", slug: "", excerpt: "", bodyMd: "", coverUrl: null, dayNo: "", tags: "", status: "draft", affiliateDisclosure: false };

function coverUploadError(code?: string): string {
  if (code === "file_too_large") return "커버 이미지가 너무 커요(최대 5MB). 더 작은 이미지로 시도해 주세요.";
  if (code === "invalid_type") return "이미지 파일(WebP·PNG·JPG)만 커버로 올릴 수 있어요.";
  if (code === "media_unavailable") return "이미지 저장소에 연결하지 못했어요. 잠시 후 다시 시도해 주세요.";
  return "커버 이미지는 올리지 못했어요. 잠시 후 저장을 다시 눌러 주세요.";
}

function toDraft(p: TripPost): Draft {
  return {
    id: p.id,
    title: p.title,
    slug: p.slug,
    excerpt: p.excerpt,
    bodyMd: p.bodyMd,
    coverUrl: p.coverUrl,
    dayNo: p.dayNo ? String(p.dayNo) : "",
    tags: p.tags,
    status: p.status,
    affiliateDisclosure: p.affiliateDisclosure,
  };
}

/** 여행별 블로그 글 — 여행 하나에 글을 원하는 만큼 만들고 개별 공유 URL(/blog/<tripSlug>/<postSlug>)로 공개 */
export default function PostsTab({ tripId, tripSlug, dayCount, onCountChange }: Props) {
  const [posts, setPosts] = useState<TripPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [coverPicked, setCoverPicked] = useState<PickedCover | null>(null);
  const [coverRemoved, setCoverRemoved] = useState(false);

  const resetCover = useCallback(() => {
    setCoverPicked((prev) => {
      if (prev) URL.revokeObjectURL(prev.previewUrl);
      return null;
    });
    setCoverRemoved(false);
  }, []);

  const openEditor = (next: Draft) => {
    resetCover();
    setDraft(next);
    setMessage("");
    setError("");
  };

  useEffect(() => {
    onCountChange?.(posts.length);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [posts.length]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/trips/${encodeURIComponent(tripId)}/posts`);
      const data = (await res.json()) as { ok: boolean; posts?: TripPost[] };
      if (data.ok && data.posts) setPosts(data.posts);
      else setError("글 목록을 불러오지 못했어요.");
    } catch {
      setError("글 목록을 불러오지 못했어요.");
    } finally {
      setLoading(false);
    }
  }, [tripId]);

  useEffect(() => {
    void load();
  }, [load]);

  const save = async (nextStatus?: "draft" | "published") => {
    if (!draft) return;
    const title = draft.title.trim();
    if (!title) {
      setError("제목을 입력해 주세요.");
      return;
    }
    setBusy(true);
    setError("");
    setMessage("");
    const status = nextStatus ?? draft.status;
    const payload = {
      title,
      slug: draft.slug.trim(),
      excerpt: draft.excerpt,
      bodyMd: draft.bodyMd,
      dayNo: draft.dayNo ? Number(draft.dayNo) : null,
      tags: draft.tags,
      status,
      affiliateDisclosure: draft.affiliateDisclosure,
    };
    try {
      const url = draft.id ? `/api/trips/${encodeURIComponent(tripId)}/posts/${encodeURIComponent(draft.id)}` : `/api/trips/${encodeURIComponent(tripId)}/posts`;
      const res = await fetch(url, { method: draft.id ? "PATCH" : "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(payload) });
      const data = (await res.json()) as { ok: boolean; post?: TripPost; error?: string };
      if (!data.ok || !data.post) {
        setError(data.error === "title_required" ? "제목을 입력해 주세요." : "저장하지 못했어요. 잠시 후 다시 시도해 주세요.");
        return;
      }
      const saved0 = data.post;
      let saved: TripPost = saved0;
      let coverWarning = "";

      // 커버 이미지: 새로 고른 파일이 있으면 올리고, 빼기로 했으면 지운다(실패해도 글 저장은 유지).
      try {
        if (coverPicked) {
          const fd = new FormData();
          fd.append("file", coverPicked.blob, "cover.webp");
          const cres = await fetch(`/api/trips/${encodeURIComponent(tripId)}/posts/${encodeURIComponent(saved0.id)}/cover`, { method: "POST", body: fd });
          const cdata = (await cres.json().catch(() => ({ ok: false }))) as { ok: boolean; post?: TripPost; error?: string };
          if (cres.ok && cdata.ok && cdata.post) {
            saved = cdata.post;
            resetCover();
          } else {
            coverWarning = coverUploadError(cdata.error);
          }
        } else if (coverRemoved && saved0.coverUrl) {
          const cres = await fetch(`/api/trips/${encodeURIComponent(tripId)}/posts/${encodeURIComponent(saved0.id)}/cover`, { method: "DELETE" });
          const cdata = (await cres.json().catch(() => ({ ok: false }))) as { ok: boolean; post?: TripPost; error?: string };
          if (cres.ok && cdata.ok && cdata.post) {
            saved = cdata.post;
            setCoverRemoved(false);
          } else {
            coverWarning = coverUploadError(cdata.error);
          }
        }
      } catch {
        coverWarning = "네트워크 오류로 커버 이미지를 마무리하지 못했어요. 저장을 다시 눌러 주세요.";
      }

      setPosts((prev) => {
        const rest = prev.filter((p) => p.id !== saved.id);
        return [saved, ...rest];
      });
      setDraft(toDraft(saved));
      if (coverWarning) setError(coverWarning);
      else setMessage(status === "published" ? "글이 공개됐어요. 아래 공개 링크로 확인하세요." : "임시저장했어요.");
    } catch {
      setError("네트워크 오류로 저장하지 못했어요.");
    } finally {
      setBusy(false);
    }
  };

  const remove = async (post: TripPost) => {
    if (!window.confirm(`“${post.title}” 글을 삭제할까요? 되돌릴 수 없어요.`)) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/trips/${encodeURIComponent(tripId)}/posts/${encodeURIComponent(post.id)}`, { method: "DELETE" });
      if (res.ok) {
        setPosts((prev) => prev.filter((p) => p.id !== post.id));
        if (draft?.id === post.id) {
          setDraft(null);
          resetCover();
        }
        setMessage("글을 삭제했어요.");
      } else setError("삭제하지 못했어요.");
    } catch {
      setError("네트워크 오류로 삭제하지 못했어요.");
    } finally {
      setBusy(false);
    }
  };

  const togglePublish = async (post: TripPost) => {
    setBusy(true);
    try {
      const next = post.status === "published" ? "draft" : "published";
      const res = await fetch(`/api/trips/${encodeURIComponent(tripId)}/posts/${encodeURIComponent(post.id)}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ status: next }),
      });
      const data = (await res.json()) as { ok: boolean; post?: TripPost };
      if (data.ok && data.post) {
        setPosts((prev) => prev.map((p) => (p.id === data.post!.id ? data.post! : p)));
        if (draft?.id === data.post.id) setDraft(toDraft(data.post));
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4" data-testid="posts-tab">
      <section className="card p-4 md:p-5">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h2 className="font-serif text-2xl font-extrabold">여행기</h2>
            <p className="mt-1 text-sm" style={{ color: "var(--muted)" }}>
              이 여행에 대한 글을 <b>원하는 만큼</b> 쓸 수 있어요. 공개한 글은 주소가 따로 생겨 <code>/blog/{tripSlug}/&lt;글 주소&gt;</code>로 공유돼요.
              예약번호·이메일·전화번호·개인 메모는 공개되지 않아요.
            </p>
          </div>
          <button type="button" className="btn-primary text-sm" onClick={() => openEditor({ ...EMPTY_DRAFT })} data-testid="post-new">
            + 새 글 쓰기
          </button>
        </div>
        {message ? <p className="mt-3 rounded-lg bg-emerald-50 px-3 py-2 text-xs text-emerald-900" role="status">{message}</p> : null}
        {error ? <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-xs text-red-800" role="alert">{error}</p> : null}
      </section>

      {draft ? (
        <section className="card p-4 md:p-5" data-testid="post-editor">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-serif text-xl font-extrabold">{draft.id ? "글 수정" : "새 여행 글"}</h3>
            <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${draft.status === "published" ? "bg-emerald-100 text-emerald-900" : "bg-[var(--paper)] text-[var(--muted)]"}`}>
              {POST_STATUS_LABEL[draft.status]}
            </span>
          </div>
          <div className="mt-3 grid gap-3 md:grid-cols-2">
            <label className="text-xs md:col-span-2">
              <span className="label">제목</span>
              <input className="input mt-1 text-base font-bold" value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} placeholder="예: 멜버른 둘째 날 — 그레이트오션로드 드라이브" data-testid="post-title" />
            </label>
            <label className="text-xs">
              <span className="label">글 주소 (slug · 비우면 제목에서 자동)</span>
              <input className="input mt-1" value={draft.slug} onChange={(e) => setDraft({ ...draft, slug: e.target.value })} placeholder="great-ocean-road" spellCheck={false} data-testid="post-slug" />
            </label>
            <label className="text-xs">
              <span className="label">연결할 일차 (선택)</span>
              <select className="input mt-1" value={draft.dayNo} onChange={(e) => setDraft({ ...draft, dayNo: e.target.value })}>
                <option value="">연결 없음</option>
                {Array.from({ length: dayCount }, (_, i) => (
                  <option key={i + 1} value={String(i + 1)}>{i + 1}일차</option>
                ))}
              </select>
            </label>
            <label className="text-xs md:col-span-2">
              <span className="label">한 줄 요약 (목록·검색에 보여요)</span>
              <input className="input mt-1" value={draft.excerpt} onChange={(e) => setDraft({ ...draft, excerpt: e.target.value })} data-testid="post-excerpt" />
            </label>
            <CoverUploader
              savedUrl={draft.coverUrl}
              picked={coverPicked}
              savedRemoved={coverRemoved}
              disabled={busy}
              onPicked={(next) => {
                setCoverPicked(next);
                if (next) setCoverRemoved(false);
              }}
              onRemoveSaved={() => setCoverRemoved(true)}
            />
            <label className="text-xs md:col-span-2">
              <span className="label">본문 (마크다운: ## 제목, - 목록, **굵게**, [링크](https://…))</span>
              <textarea className="input mt-1 min-h-60 font-mono text-sm leading-relaxed" value={draft.bodyMd} onChange={(e) => setDraft({ ...draft, bodyMd: e.target.value })} placeholder="여기에 글을 써 주세요." data-testid="post-body" />
            </label>
            <label className="text-xs">
              <span className="label">태그 (쉼표 구분)</span>
              <input className="input mt-1" value={draft.tags} onChange={(e) => setDraft({ ...draft, tags: e.target.value })} placeholder="멜버른, 그레이트오션로드" />
            </label>
            <label className="flex items-end gap-2 pb-1 text-xs">
              <input type="checkbox" checked={draft.affiliateDisclosure} onChange={(e) => setDraft({ ...draft, affiliateDisclosure: e.target.checked })} />
              <span>제휴 링크가 들어 있어요 → 글 상단에 <b>대가성 문구(“제공받습니다”)</b> 표시</span>
            </label>
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <button type="button" className="btn-ghost text-sm" disabled={busy} onClick={() => save("draft")} data-testid="post-save-draft">임시저장</button>
            <button type="button" className="btn-primary text-sm" disabled={busy} onClick={() => save("published")} data-testid="post-save-publish">{draft.status === "published" ? "공개 수정 저장" : "공개 발행"}</button>
            <button type="button" className="btn-ghost text-sm" onClick={() => { setDraft(null); setError(""); resetCover(); }}>닫기</button>
            {draft.id && draft.status === "published" ? (
              <a className="inline-flex min-h-11 items-center text-sm font-bold underline" href={`/blog/${tripSlug}/${draft.slug || ""}`} target="_blank" rel="noopener noreferrer" data-testid="post-public-link">
                공개 글 보기 ↗
              </a>
            ) : null}
            {draft.id ? (
              <button
                type="button"
                className="ml-auto inline-flex min-h-11 items-center px-2 text-sm text-red-700 underline"
                onClick={() => {
                  const p = posts.find((x) => x.id === draft.id);
                  if (p) void remove(p);
                }}
              >
                이 글 삭제
              </button>
            ) : null}
          </div>
        </section>
      ) : null}

      <section className="card p-4">
        <h3 className="label">이 여행의 글 {posts.length}편</h3>
        {loading ? (
          <p className="mt-2 text-sm" style={{ color: "var(--muted)" }}>불러오는 중…</p>
        ) : posts.length === 0 ? (
          <p className="mt-2 text-sm" style={{ color: "var(--muted)" }}>아직 쓴 글이 없어요. “+ 새 글 쓰기”로 첫 여행기를 남겨 보세요.</p>
        ) : (
          <ul className="mt-2 divide-y divide-[var(--line)]" data-testid="post-list">
            {posts.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center gap-2 py-2.5 text-sm">
                {p.coverUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={p.coverUrl} alt="" className="h-9 w-12 shrink-0 rounded-md object-cover" loading="lazy" data-testid="post-list-cover" />
                ) : null}
                <span className={`rounded-full px-2 py-0.5 text-xs font-bold ${p.status === "published" ? "bg-emerald-100 text-emerald-900" : "bg-[var(--paper)]"}`}>{POST_STATUS_LABEL[p.status]}</span>
                <b>{p.title}</b>
                <span className="text-xs" style={{ color: "var(--muted)" }}>
                  {p.dayNo ? `${p.dayNo}일차 · ` : ""}
                  {p.publishedAt ? `${p.publishedAt.slice(0, 10)} 공개 · ` : ""}
                  {p.updatedAt ? `수정 ${p.updatedAt.slice(0, 16).replace("T", " ")}` : ""}
                </span>
                <span className="ml-auto flex items-center gap-2">
                  {p.status === "published" ? (
                    <a className="inline-flex min-h-11 items-center break-all text-sm underline" href={`/blog/${tripSlug}/${p.slug}`} target="_blank" rel="noopener noreferrer">/blog/{tripSlug}/{p.slug} ↗</a>
                  ) : null}
                  <button type="button" className="inline-flex min-h-11 items-center px-1 text-sm underline" onClick={() => openEditor(toDraft(p))}>편집</button>
                  <button type="button" className="inline-flex min-h-11 items-center px-1 text-sm underline" disabled={busy} onClick={() => void togglePublish(p)}>{p.status === "published" ? "공개 해제" : "공개"}</button>
                  <button type="button" className="inline-flex min-h-11 items-center px-1 text-sm text-red-700 underline" disabled={busy} onClick={() => void remove(p)}>삭제</button>
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
