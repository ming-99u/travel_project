import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getD1 } from "@/lib/db";
import { getTripBySlugPublic, mapPost, listPublishedPosts, type PostRow } from "@/lib/server/store";
import { redactSensitive } from "@/lib/sensitive";
import { renderMarkdown } from "@/lib/markdown";
import { AffiliateBadge } from "@/components/AffiliateSlot";
import JsonLd from "@/components/JsonLd";
import { publicCoverUrl } from "@/lib/media";

const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://travel.mmiinngg.com").replace(/\/+$/, "");

export const dynamic = "force-dynamic";

interface Params {
  tripSlug: string;
  postSlug: string;
}

async function loadPost(tripSlug: string, postSlug: string) {
  const db = await getD1();
  if (!db) return null;
  const row = await db
    .prepare("SELECT p.* FROM tp_posts p JOIN tp_trips t ON t.id = p.trip_id WHERE t.slug = ? AND p.slug = ? AND p.status = 'published'")
    .bind(tripSlug, postSlug)
    .first();
  if (!row) return null;
  return mapPost(row as Record<string, unknown>);
}

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const p = await params;
  const tripSlug = decodeURIComponent(p.tripSlug);
  const postSlug = decodeURIComponent(p.postSlug);
  const post = await loadPost(tripSlug, postSlug);
  if (!post) return { title: "글을 찾지 못했어요" };
  const title = redactSensitive(post.title).text;
  const desc = redactSensitive(post.excerpt || post.title).text.slice(0, 155);
  const cover = publicCoverUrl(post.coverUrl, SITE_URL);
  return {
    title: `${title} | 트래블모아`,
    description: desc,
    alternates: { canonical: `/blog/${tripSlug}/${postSlug}` },
    openGraph: {
      type: "article",
      title,
      description: desc,
      url: `/blog/${tripSlug}/${postSlug}`,
      ...(cover ? { images: [{ url: cover, alt: title }] } : {}),
    },
    twitter: {
      card: cover ? "summary_large_image" : "summary",
      title,
      description: desc,
      ...(cover ? { images: [cover] } : {}),
    },
  };
}

export default async function BlogPostPage({ params }: { params: Promise<Params> }) {
  const p = await params;
  const tripSlug = decodeURIComponent(p.tripSlug);
  const postSlug = decodeURIComponent(p.postSlug);
  const db = await getD1();
  if (!db) notFound();
  const trip = await getTripBySlugPublic(db, tripSlug);
  if (!trip) notFound();
  const post = await loadPost(tripSlug, postSlug);
  if (!post) notFound();

  const all = (await listPublishedPosts(db, trip.id)).slice().sort((a, b) => (a.publishedAt ?? a.createdAt).localeCompare(b.publishedAt ?? b.createdAt));
  const idx = all.findIndex((x) => x.id === post.id);
  const prev = idx > 0 ? all[idx - 1] : null;
  const next = idx >= 0 && idx < all.length - 1 ? all[idx + 1] : null;

  const title = redactSensitive(post.title).text;
  const excerpt = redactSensitive(post.excerpt).text;
  const bodyHtml = renderMarkdown(redactSensitive(post.bodyMd).text);
  const site = SITE_URL;
  const canonical = `${site}/blog/${tripSlug}/${postSlug}`;
  const cover = publicCoverUrl(post.coverUrl, site);
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: title,
    description: excerpt,
    ...(cover ? { image: [cover] } : {}),
    datePublished: post.publishedAt,
    dateModified: post.updatedAt,
    inLanguage: "ko-KR",
    url: canonical,
    isPartOf: { "@type": "Blog", name: `${trip.title} 여행 블로그`, url: `${site}/blog/${tripSlug}` },
  };

  return (
    <main className="mx-auto max-w-3xl px-4 pb-20 pt-6 md:px-6" data-testid="blog-post">
      <JsonLd data={jsonLd} />
      <nav className="text-xs" style={{ color: "var(--muted)" }}>
        <a href="/" className="hover:underline">홈</a> <span aria-hidden>›</span> <a href="/blog" className="hover:underline">여행 블로그</a> <span aria-hidden>›</span>{" "}
        <a href={`/blog/${tripSlug}`} className="hover:underline">{trip.title}</a> <span aria-hidden>›</span> <span className="font-bold" style={{ color: "var(--ink)" }}>{title}</span>
      </nav>

      <header className="mt-3">
        <p className="text-xs font-extrabold tracking-[0.14em]" style={{ color: "var(--coral)" }}>
          {post.dayNo ? `DAY ${post.dayNo} · ` : ""}{trip.title}
        </p>
        <h1 className="mt-1 font-serif text-3xl font-extrabold leading-tight tracking-tight md:text-4xl">{title}</h1>
        <p className="mt-2 text-xs" style={{ color: "var(--muted)" }}>
          {post.publishedAt ? `${post.publishedAt.slice(0, 10)} 공개` : ""}{post.tags ? ` · ${post.tags}` : ""}
        </p>
      </header>

      {cover ? (
        <figure className="mt-4 overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--paper)]" data-testid="blog-post-cover">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={cover} alt={title} className="block h-auto w-full object-cover" loading="eager" data-testid="blog-post-cover-img" />
        </figure>
      ) : null}

      {post.affiliateDisclosure ? (
        <div className="mt-4">
          <AffiliateBadge show />
        </div>
      ) : null}

      {excerpt ? <p className="mt-4 text-[15px] font-medium leading-relaxed" style={{ color: "var(--muted)" }}>{excerpt}</p> : null}

      <article className="prose-trip card mt-4 p-5 md:p-7" dangerouslySetInnerHTML={{ __html: bodyHtml }} data-testid="blog-post-body" />

      {/* 시리즈 내비게이션 */}
      <nav className="mt-6" aria-label="이 여행의 다른 글">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-serif text-lg font-extrabold">이 여행의 다른 글</h2>
          <a href={`/blog/${tripSlug}`} className="text-xs underline">글 목록 →</a>
        </div>
        <div className="mt-2 grid gap-2 sm:grid-cols-2">
          {prev ? (
            <a href={`/blog/${tripSlug}/${prev.slug}`} className="card block p-3 text-sm">
              <span className="block text-[11px]" style={{ color: "var(--muted)" }}>← 이전 글</span>
              <b>{redactSensitive(prev.title).text}</b>
            </a>
          ) : <span />}
          {next ? (
            <a href={`/blog/${tripSlug}/${next.slug}`} className="card block p-3 text-right text-sm">
              <span className="block text-[11px]" style={{ color: "var(--muted)" }}>다음 글 →</span>
              <b>{redactSensitive(next.title).text}</b>
            </a>
          ) : null}
        </div>
        {all.length > 0 ? (
          <ol className="mt-3 divide-y divide-[var(--line)] rounded-xl border border-[var(--line)] bg-white text-sm">
            {all.map((x, i) => (
              <li key={x.id}>
                <a href={`/blog/${tripSlug}/${x.slug}`} className={`flex items-center gap-2 px-3 py-2 hover:bg-[var(--paper)] ${x.id === post.id ? "font-extrabold" : ""}`}>
                  <span className="w-6 text-xs" style={{ color: "var(--muted)" }}>{i + 1}</span>
                  <span>{redactSensitive(x.title).text}</span>
                  {x.id === post.id ? <span className="ml-auto text-[11px]" style={{ color: "var(--coral)" }}>지금 읽는 글</span> : null}
                </a>
              </li>
            ))}
          </ol>
        ) : null}
      </nav>

      {trip.shareEnabled && trip.shareToken ? (
        <p className="mt-6 text-sm">
          <a href={`/s/${trip.shareToken}`} className="font-bold underline">이 여행 전체 계획 한눈에 보기 →</a>
        </p>
      ) : null}

      <footer className="mt-8 border-t border-[var(--line)] pt-4 text-xs" style={{ color: "var(--muted)" }}>
        <p>이 글은 트래블모아에서 여행 계획과 함께 작성·공개됐어요. 이메일·전화번호·예약번호 형태는 공개 시 자동으로 가려져요.</p>
      </footer>
    </main>
  );
}
