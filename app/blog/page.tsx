import type { Metadata } from "next";
import { getD1 } from "@/lib/db";
import { listRecentPublished } from "@/lib/server/store";
import { publicCoverUrl } from "@/lib/media";
import { getDemoTrip } from "@/lib/data/trip";
import { buildHub } from "@/lib/public/build";
import { MELBOURNE_DAY_NARRATIVES } from "@/lib/data/day-narratives";

const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://travel.mmiinngg.com").replace(/\/+$/, "");

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "여행기 | 트래블모아",
  description: "트래블모아에서 공개된 여행기 글 모음 — 여행 계획과 기록을 날짜별로 나눠 쓴 여행기.",
  alternates: { canonical: "/blog" },
};

export default async function BlogIndexPage() {
  const db = await getD1();
  const rows = db ? await listRecentPublished(db, 40).catch(() => []) : [];

  // 공개 여행기 시리즈(관리자 멜버른 7박 8일) — 비식별 샘플 기준, 정적 공개 글
  const hub = buildHub(getDemoTrip());
  const seriesDays = hub.itineraryTable.map((d) => ({
    ...d,
    excerpt: (MELBOURNE_DAY_NARRATIVES[d.no]?.paragraphs[0] ?? d.highlights).slice(0, 120),
  }));

  return (
    <main className="mx-auto max-w-3xl px-4 pb-20 pt-6 md:px-6">
      <nav className="text-xs" style={{ color: "var(--muted)" }}>
        <a href="/" className="hover:underline">홈</a> <span aria-hidden>›</span> <span className="font-bold" style={{ color: "var(--ink)" }}>여행기</span>
      </nav>
      <h1 className="mt-2 font-serif text-3xl font-extrabold tracking-tight">여행기</h1>
      <p className="mt-1 text-sm" style={{ color: "var(--muted)" }}>공개된 여행기를 최근 순으로 모았어요. 날짜별 여행기와 계획 글이 함께 올라와요.</p>

      {rows.length > 0 ? (
        <section className="mt-6" aria-labelledby="blog-recent-title">
          <h2 id="blog-recent-title" className="font-serif text-xl font-extrabold tracking-tight">공개된 여행기 글</h2>
          <ul className="mt-3 space-y-3">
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
        </section>
      ) : null}

      <section className="mt-6" aria-labelledby="blog-series-title">
        <h2 id="blog-series-title" className="font-serif text-xl font-extrabold tracking-tight">샘플 여행기 · {hub.title}</h2>
        <p className="mt-1 text-sm" style={{ color: "var(--muted)" }}>{hub.datesLabel} · {hub.party} · 비식별 샘플 여행이라 실제 예약번호·실명은 들어 있지 않아요.</p>

        <a href={hub.basePath} className="card mt-3 flex items-start gap-3 p-4 hover:bg-white">
          <span className="block h-16 w-24 shrink-0 overflow-hidden rounded-xl bg-[var(--paper)]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/og-default.png" alt="" className="h-full w-full object-cover" loading="lazy" />
          </span>
          <span className="min-w-0 grow">
            <span className="block text-xs font-bold" style={{ color: "var(--coral)" }}>전체 계획 · 동선 한 장</span>
            <span className="mt-0.5 block font-serif text-xl font-extrabold">{hub.heading}</span>
            <span className="mt-1 block text-sm" style={{ color: "var(--muted)" }}>{hub.tagline}</span>
          </span>
        </a>

        <ol className="mt-3 space-y-3">
          {seriesDays.map((d) => (
            <li key={d.no}>
              <a href={d.href} className="card flex items-start gap-3 p-4 hover:bg-white" data-testid="blog-series-card">
                <span className="flex h-16 w-24 shrink-0 items-center justify-center rounded-xl bg-[var(--paper)] font-serif text-xl font-extrabold" style={{ color: "var(--coral)" }}>{d.no}일차</span>
                <span className="min-w-0 grow">
                  <span className="block text-xs font-bold" style={{ color: "var(--coral)" }}>{hub.title} · {d.no}일차 · {d.date.slice(5).replace("-", "/")} ({d.weekday})</span>
                  <span className="mt-0.5 block font-serif text-xl font-extrabold">{d.title}</span>
                  <span className="mt-1 block text-sm" style={{ color: "var(--muted)" }}>{d.excerpt}</span>
                </span>
              </a>
            </li>
          ))}
        </ol>
      </section>
    </main>
  );
}
