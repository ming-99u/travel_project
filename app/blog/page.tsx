import type { Metadata } from "next";
import { getD1 } from "@/lib/db";
import { listRecentPublished } from "@/lib/server/store";
import { publicCoverUrl } from "@/lib/media";

const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://travel.mmiinngg.com").replace(/\/+$/, "");

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "여행 블로그 | 트래블모아",
  description: "트래블모아에서 공개된 여행 블로그 글 모음 — 여행 계획과 기록을 날짜별로 나눠 쓴 여행기.",
  alternates: { canonical: "/blog" },
};

export default async function BlogIndexPage() {
  const db = await getD1();
  const rows = db ? await listRecentPublished(db, 40).catch(() => []) : [];
  return (
    <main className="mx-auto max-w-3xl px-4 pb-20 pt-6 md:px-6">
      <nav className="text-xs" style={{ color: "var(--muted)" }}>
        <a href="/" className="hover:underline">홈</a> <span aria-hidden>›</span> <span className="font-bold" style={{ color: "var(--ink)" }}>여행 블로그</span>
      </nav>
      <h1 className="mt-2 font-serif text-3xl font-extrabold tracking-tight">여행 블로그</h1>
      <p className="mt-1 text-sm" style={{ color: "var(--muted)" }}>공개된 여행 블로그 글을 최근 순으로 모았어요.</p>
      {rows.length === 0 ? (
        <p className="card mt-5 p-6 text-sm" style={{ color: "var(--muted)" }}>아직 공개된 글이 없어요. 샘플 여행기는 <a className="underline" href="/au/melbourne/melbourne-2027-7n8d">멜버른 7박 8일 시리즈</a>에서 볼 수 있어요.</p>
      ) : (
        <ul className="mt-5 space-y-3">
          {rows.map(({ post, tripSlug, tripTitle, isOperator }) => {
            const cover = publicCoverUrl(post.coverUrl, SITE_URL);
            return (
              <li key={post.id}>
                <a href={`/blog/${tripSlug}/${post.slug}`} className="card flex items-start gap-3 p-4 hover:bg-white">
                  {cover ? (
                    <span className="block h-16 w-24 shrink-0 overflow-hidden rounded-xl bg-[var(--paper)]">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={cover} alt="" className="h-full w-full object-cover" loading="lazy" />
                    </span>
                  ) : null}
                  <span className="min-w-0 grow">
                    <span className="block text-xs font-bold" style={{ color: "var(--coral)" }}>{tripTitle}{isOperator ? " · 관리자 공개 여행" : ""}</span>
                    <span className="mt-0.5 block font-serif text-xl font-extrabold">{post.title}</span>
                    {post.excerpt ? <span className="mt-1 block text-sm" style={{ color: "var(--muted)" }}>{post.excerpt}</span> : null}
                    <span className="mt-1 block text-xs" style={{ color: "var(--muted)" }}>{post.publishedAt ? post.publishedAt.slice(0, 10) : ""}</span>
                  </span>
                </a>
              </li>
            );
          })}
        </ul>
      )}
    </main>
  );
}
