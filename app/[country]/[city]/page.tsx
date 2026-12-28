import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DEMO_CITY, DEMO_COUNTRY, getDemoTrip } from "@/lib/data/trip";
import { buildHub } from "@/lib/public/build";
import { shortDate } from "@/lib/format";

interface Params {
  country: string;
  city: string;
}

function isDemo(p: Params): boolean {
  return decodeURIComponent(p.country) === DEMO_COUNTRY && decodeURIComponent(p.city) === DEMO_CITY;
}

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const p = await params;
  if (!isDemo(p)) return { title: "도시를 찾지 못했어요" };
  return {
    title: "멜버른 여행기",
    description: "멜버른 여행기 목록 — 전체 계획·동선 요약과 날짜별 기록",
    alternates: { canonical: `/${DEMO_COUNTRY}/${DEMO_CITY}` },
  };
}

export default async function CityIndexPage({ params }: { params: Promise<Params> }) {
  const p = await params;
  if (!isDemo(p)) notFound();
  const state = getDemoTrip();
  const hub = buildHub(state);

  return (
    <main className="mx-auto max-w-3xl px-4 pb-20 pt-6 md:px-6">
      <nav aria-label="breadcrumb" className="text-xs" style={{ color: "var(--muted)" }}>
        <a href="/" className="inline-flex min-h-11 items-center hover:underline">홈</a> <span aria-hidden>›</span>
        <a href={`/${hub.country.slug}`} className="inline-flex min-h-11 items-center hover:underline">{hub.country.name}</a> <span aria-hidden>›</span>
        <span className="font-bold" style={{ color: "var(--ink)" }}>{hub.city.name}</span>
      </nav>
      <h1 className="mt-2 font-serif text-3xl font-extrabold tracking-tight">{hub.city.name} 여행기</h1>
      <p className="mt-1 text-sm" style={{ color: "var(--muted)" }}>{hub.tagline}</p>

      <article className="card mt-5 p-5">
        <p className="text-xs font-extrabold tracking-wide" style={{ color: "var(--coral)" }}>
          SERIES · {hub.summary.days}일 {hub.summary.nights}박 · {hub.party}
        </p>
        <h2 className="mt-1 font-serif text-2xl font-extrabold">
          <a href={hub.basePath} className="underline-offset-4 hover:underline">{hub.title} 전체 계획 · 동선 요약 →</a>
        </h2>
        <p className="mt-1 text-sm" style={{ color: "var(--muted)" }}>{hub.datesLabel}</p>
        <p className="mt-3 text-sm leading-relaxed">{hub.intro}</p>
        <ol className="mt-4 divide-y divide-[var(--line)] text-sm">
          {hub.toc.map((t) => (
            <li key={t.no}>
              <a className="flex min-h-11 flex-wrap items-center gap-2 rounded-lg px-2 py-2 transition hover:bg-[var(--paper)] focus-visible:outline-2 focus-visible:outline-[var(--coral)]" href={t.href} aria-label={`${t.no}일차 ${t.title} 여행기 열기`}>
                <span className="rounded-full bg-[var(--paper)] px-2 py-0.5 text-xs font-bold ring-1 ring-[var(--line)]">{t.no}일차</span>
                <span>{t.title}</span>
                <span className="ml-auto text-xs" style={{ color: "var(--muted)" }}>{shortDate(t.date)}</span>
              </a>
            </li>
          ))}
        </ol>
      </article>
    </main>
  );
}
