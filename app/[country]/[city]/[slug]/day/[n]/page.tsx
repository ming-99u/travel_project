import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AffiliateBadge, AffiliateInline } from "@/components/AffiliateSlot";
import { adminDayAffiliateLinks } from "@/lib/monetization";
import JsonLd from "@/components/JsonLd";
import BackButton from "@/components/BackButton";
import { DEMO_CITY, DEMO_COUNTRY, DEMO_TRIP_SLUG, getDemoTrip } from "@/lib/data/trip";
import { buildDay, buildHub } from "@/lib/public/build";
import { shortDate, weekdayKo } from "@/lib/format";
import { MELBOURNE_DAY_NARRATIVES } from "@/lib/data/day-narratives";
import { DEFAULT_OG_IMAGE, DEFAULT_OG_IMAGE_PATH } from "@/lib/og";

interface Params {
  country: string;
  city: string;
  slug: string;
  n: string;
}

function isDemo(p: Params): boolean {
  return (
    decodeURIComponent(p.country) === DEMO_COUNTRY &&
    decodeURIComponent(p.city) === DEMO_CITY &&
    decodeURIComponent(p.slug) === DEMO_TRIP_SLUG
  );
}

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const p = await params;
  if (!isDemo(p)) return { title: "여행기를 찾지 못했어요" };
  const no = Number(p.n);
  const state = getDemoTrip();
  const day = Number.isInteger(no) ? buildDay(state, no) : null;
  if (!day) return { title: "여행기를 찾지 못했어요" };
  const path = `${day.basePath}/day/${day.seriesNo}`;
  const dayDesc = `${day.heading} — ${day.summary || day.intro}`.slice(0, 155);
  return {
    title: `${day.heading} (${day.date} ${day.weekday}) | ${day.seriesTitle}`,
    description: dayDesc,
    alternates: { canonical: path },
    openGraph: { type: "article", title: `${day.heading}`, description: day.summary || day.intro, url: path, images: [DEFAULT_OG_IMAGE] },
    twitter: { card: "summary_large_image", title: day.heading, description: dayDesc, images: [DEFAULT_OG_IMAGE_PATH] },
  };
}

export default async function DayPage({ params }: { params: Promise<Params> }) {
  const p = await params;
  if (!isDemo(p)) notFound();
  const no = Number(p.n);
  const state = getDemoTrip();
  const day = Number.isInteger(no) ? buildDay(state, no) : null;
  if (!day) notFound();
  const hub = buildHub(state);
  const site = process.env.NEXT_PUBLIC_SITE_URL || "https://travel.mmiinngg.com";
  const canonical = `${site}${day.basePath}/day/${day.seriesNo}`;

  const jsonLd = [
    {
      "@context": "https://schema.org",
      "@type": "BlogPosting",
      headline: day.heading,
      datePublished: day.date,
      inLanguage: "ko-KR",
      url: canonical,
      articleSection: day.seriesTitle,
      position: day.seriesNo,
      description: day.summary,
      isPartOf: {
        "@type": "Blog",
        name: `${day.seriesTitle} 여행기`,
        url: `${site}${day.basePath}`,
      },
      mainEntityOfPage: canonical,
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: day.breadcrumb.map((b, i) => ({
        "@type": "ListItem",
        position: i + 1,
        name: b.name,
        item: `${site}${b.href}`,
      })),
    },
  ];

  return (
    <main className="mx-auto max-w-3xl px-4 pb-20 pt-5 md:px-6">
      <BackButton fallback={day.hubHref} label="전체 계획" />
      <JsonLd data={jsonLd} />
      <nav aria-label="breadcrumb" className="flex flex-wrap items-center gap-1.5 text-xs" style={{ color: "var(--muted)" }}>
        <a href="/" className="hover:underline">홈</a>
        <span aria-hidden>›</span>
        <a href={`/${day.country.slug}`} className="hover:underline">{day.country.name}</a>
        <span aria-hidden>›</span>
        <a href={`/${day.country.slug}/${day.city.slug}`} className="hover:underline">{day.city.name}</a>
        <span aria-hidden>›</span>
        <a href={day.hubHref} className="hover:underline">{day.seriesTitle}</a>
        <span aria-hidden>›</span>
        <span className="font-bold" style={{ color: "var(--ink)" }}>{day.seriesNo}일차</span>
      </nav>

      <header className="mt-3">
        <p className="text-xs font-extrabold tracking-[0.14em]" style={{ color: "var(--coral)" }}>
          {day.seriesTitle} · 전체 {day.total}일 중 {day.seriesNo}일차 · {day.date} {weekdayKo(day.date)}
        </p>
        <h1 className="mt-2 font-serif text-3xl font-extrabold leading-tight tracking-tight md:text-4xl">{day.heading}</h1>
        {day.summary ? <p className="mt-2 text-base" style={{ color: "var(--muted)" }}>{day.summary}</p> : null}
        <ul className="mt-3 flex flex-wrap gap-1.5 text-xs">
          {day.routeText ? <li className="rounded-full bg-white px-2.5 py-1 ring-1 ring-[var(--line)]">동선 · {day.routeText}</li> : null}
          {day.stayLabel ? <li className="rounded-full bg-white px-2.5 py-1 ring-1 ring-[var(--line)]">숙소 · {day.stayLabel}</li> : null}
          {day.food ? <li className="rounded-full bg-white px-2.5 py-1 ring-1 ring-[var(--line)]">먹거리 · {day.food}</li> : null}
        </ul>
      </header>

      <div className="mt-5">
        <AffiliateBadge
          show={
            adminDayAffiliateLinks(
              { no: day.seriesNo, title: day.title, summary: day.summary, routeText: day.routeText, stay: day.stayLabel },
              { isOperatorTrip: true },
            ).length > 0
          }
        />
      </div>

      <article className="prose-trip">
        {(MELBOURNE_DAY_NARRATIVES[day.seriesNo]?.paragraphs ?? (day.intro ? [day.intro] : [])).map((para) => (
          <p key={para.slice(0, 24)} className="text-[16px] leading-[1.9]">{para}</p>
        ))}
        {MELBOURNE_DAY_NARRATIVES[day.seriesNo]?.flow ? (
          <p className="text-[16px] leading-[1.9]">{MELBOURNE_DAY_NARRATIVES[day.seriesNo].flow}</p>
        ) : null}

        <h2>오늘의 일정</h2>
        {/* 고지 문구는 제목 아래 배지(AffiliateBadge) 한 번만 — 여기서는 중복 표시하지 않는다 */}
        <AffiliateInline
          showDisclosure={false}
          links={adminDayAffiliateLinks(
            { no: day.seriesNo, title: day.title, summary: day.summary, routeText: day.routeText, stay: day.stayLabel },
            { isOperatorTrip: true },
          )}
        />
        <ol className="day-timeline ml-1.5 mt-3 list-none space-y-0 border-l-2 border-[var(--line)] pl-5">
          {day.items.map((it, i) => (
            <li key={`${it.time}-${i}`} className="relative pb-4">
              <span className="absolute -left-[27px] top-1.5 h-3 w-3 rounded-full border-2 border-white bg-[var(--teal)]" aria-hidden />
              <p className="text-xs font-extrabold" style={{ color: "var(--teal)" }}>{it.time || "시간 미정"}</p>
              <p className="mt-0.5 text-[15px] font-medium leading-relaxed">{it.text}</p>
              {it.publicNote ? <p className="mt-1 text-xs" style={{ color: "var(--muted)" }}>{it.publicNote}</p> : null}
            </li>
          ))}
        </ol>

        {MELBOURNE_DAY_NARRATIVES[day.seriesNo]?.closing ? (
          <p className="text-[16px] leading-[1.9]">{MELBOURNE_DAY_NARRATIVES[day.seriesNo].closing}</p>
        ) : null}

        {day.tips.length > 0 ? (
          <>
            <h2>이 날의 팁</h2>
            <div className="mt-3 grid gap-2">
              {day.tips.map((t) => (
                <article key={t.title} className="card p-4">
                  <h3 className="text-sm font-extrabold">{t.title}</h3>
                  <p className="mt-1 text-sm leading-relaxed" style={{ color: "var(--muted)" }}>{t.text}</p>
                </article>
              ))}
            </div>
          </>
        ) : null}
      </article>

      {/* 이전 / 다음 */}
      <nav className="mt-8 grid gap-2 sm:grid-cols-2" aria-label="이전 다음 글">
        {day.prev ? (
          <a href={day.prev.href} className="card flex min-h-11 flex-col gap-0.5 p-4 transition hover:border-[var(--coral)] hover:shadow-md focus-visible:outline-2 focus-visible:outline-[var(--coral)] active:scale-[0.995]">
            <span className="text-xs" style={{ color: "var(--muted)" }}>← {day.prev.no}일차</span>
            <b>{day.prev.title}</b>
          </a>
        ) : <span />}
        {day.next ? (
          <a href={day.next.href} className="card flex min-h-11 flex-col items-end gap-0.5 p-4 text-right transition hover:border-[var(--coral)] hover:shadow-md focus-visible:outline-2 focus-visible:outline-[var(--coral)] active:scale-[0.995]">
            <span className="text-xs" style={{ color: "var(--muted)" }}>{day.next.no}일차 →</span>
            <b>{day.next.title}</b>
          </a>
        ) : null}
      </nav>

      <div className="mt-4 flex flex-wrap gap-2">
        <a href={day.hubHref} className="btn-primary">전체 계획 · 동선지도로</a>
        <a href="/" className="btn-ghost">트래블모아 홈</a>
      </div>

      {/* 시리즈 목차 */}
      <details className="card mt-6 p-4" open>
        <summary className="cursor-pointer text-sm font-extrabold">{day.seriesTitle} 여행기 목차</summary>
        <ol className="mt-2 divide-y divide-[var(--line)] text-sm">
          <li className="py-2">
            <a href={day.hubHref} className="hover:underline">
              <span className="mr-1.5 rounded-full bg-[var(--ink)] px-2 py-0.5 text-xs font-bold text-white">전체</span>
              전체 계획 · 동선 요약
            </a>
          </li>
          {day.toc.map((t) => (
            <li key={t.no}>
              <a
                href={t.href}
                className={`flex min-h-11 flex-wrap items-center gap-x-2 gap-y-1 rounded-lg px-2 py-2 transition hover:bg-[var(--paper)] focus-visible:outline-2 focus-visible:outline-[var(--coral)] ${t.no === day.seriesNo ? "font-extrabold" : ""}`}
                aria-label={`${t.no}일차 ${t.title} 여행기 열기`}
                aria-current={t.no === day.seriesNo ? "page" : undefined}
              >
                <span className="rounded-full bg-[var(--paper)] px-2 py-0.5 text-xs font-bold ring-1 ring-[var(--line)]">{t.no}일차</span>
                <span>{t.title}</span>
                <span className="ml-auto text-xs" style={{ color: "var(--muted)" }}>{shortDate(t.date)}</span>
                {t.no === day.seriesNo ? <span className="text-xs" style={{ color: "var(--coral)" }}>지금 읽는 글</span> : null}
              </a>
            </li>
          ))}
        </ol>
        <p className="mt-2 text-xs" style={{ color: "var(--muted)" }}>
          동선지도 인포그래픽은 <a href={day.hubHref} className="underline underline-offset-2">전체 계획</a>에서 볼 수 있어요.
        </p>
      </details>

      <footer className="mt-8 border-t border-[var(--line)] pt-4 text-xs" style={{ color: "var(--muted)" }}>
        발행{day.publishedAt ? ` · ${day.publishedAt.slice(0, 10)}` : ""} · {hub.title}
      </footer>
    </main>
  );
}
