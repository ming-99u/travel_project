import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getD1 } from "@/lib/db";
import { getTripBySlugPublic, listPublishedPosts } from "@/lib/server/store";
import { longDate, tripNights } from "@/lib/format";
import { publicCoverUrl } from "@/lib/media";

const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://travel.mmiinngg.com").replace(/\/+$/, "");

export const dynamic = "force-dynamic";

interface Params {
  tripSlug: string;
}

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { tripSlug } = await params;
  const db = await getD1();
  const trip = db ? await getTripBySlugPublic(db, decodeURIComponent(tripSlug)) : null;
  if (!trip) return { title: "여행 블로그를 찾지 못했어요" };
  return {
    title: `${trip.title} 여행 블로그 | 트래블모아`,
    description: `${trip.title} — 여행 계획과 기록을 담은 블로그 글 모음`,
    alternates: { canonical: `/blog/${trip.slug}` },
  };
}

export default async function TripBlogIndexPage({ params }: { params: Promise<Params> }) {
  const { tripSlug } = await params;
  const slug = decodeURIComponent(tripSlug);
  const db = await getD1();
  if (!db) notFound();
  const trip = await getTripBySlugPublic(db, slug);
  if (!trip) notFound();
  const posts = await listPublishedPosts(db, trip.id);

  return (
    <main className="mx-auto max-w-3xl px-4 pb-20 pt-6 md:px-6" data-testid="trip-blog-index">
      <nav className="text-xs" style={{ color: "var(--muted)" }}>
        <a href="/" className="hover:underline">홈</a> <span aria-hidden>›</span> <a href="/blog" className="hover:underline">여행 블로그</a> <span aria-hidden>›</span> <span className="font-bold" style={{ color: "var(--ink)" }}>{trip.title}</span>
      </nav>
      <h1 className="mt-2 font-serif text-3xl font-extrabold tracking-tight">{trip.title} 여행 블로그</h1>
      <p className="mt-1 text-sm" style={{ color: "var(--muted)" }}>
        {longDate(trip.startDate)} ~ {longDate(trip.endDate)} · {tripNights(trip.startDate, trip.endDate)}박 · 글 {posts.length}편
      </p>
      {trip.shareEnabled && trip.shareToken ? (
        <p className="mt-3 text-sm">
          <a href={`/s/${trip.shareToken}`} className="font-bold underline">여행 전체 한눈에 보기 (공유 페이지) →</a>
        </p>
      ) : null}
      {posts.length === 0 ? (
        <p className="card mt-5 p-6 text-sm" style={{ color: "var(--muted)" }}>아직 공개된 글이 없어요.</p>
      ) : (
        <ol className="mt-5 space-y-3">
          {posts.map((p, i) => {
            const cover = publicCoverUrl(p.coverUrl, SITE_URL);
            return (
              <li key={p.id}>
                <a href={`/blog/${trip.slug}/${p.slug}`} className="card flex items-start gap-3 p-4 hover:bg-white" data-testid="trip-blog-card">
                  {cover ? (
                    <span className="block h-16 w-24 shrink-0 overflow-hidden rounded-xl bg-[var(--paper)]">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={cover} alt="" className="h-full w-full object-cover" loading="lazy" data-testid="blog-card-cover" />
                    </span>
                  ) : null}
                  <span className="min-w-0 grow">
                    <span className="block text-xs font-bold" style={{ color: "var(--coral)" }}>
                      {p.dayNo ? `${p.dayNo}일차 · ` : ""}글 {posts.length - i}
                    </span>
                    <h2 className="mt-0.5 font-serif text-xl font-extrabold">{p.title}</h2>
                    {p.excerpt ? <span className="mt-1 block text-sm" style={{ color: "var(--muted)" }}>{p.excerpt}</span> : null}
                    <span className="mt-1 block text-xs" style={{ color: "var(--muted)" }}>{p.publishedAt ? p.publishedAt.slice(0, 10) : ""}{p.affiliateDisclosure ? " · 제휴 링크 포함(제공받습니다)" : ""}</span>
                  </span>
                </a>
              </li>
            );
          })}
        </ol>
      )}
    </main>
  );
}
