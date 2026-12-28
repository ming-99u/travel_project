import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DEMO_COUNTRY, getDemoTrip } from "@/lib/data/trip";
import { buildHub } from "@/lib/public/build";
import { shortDate } from "@/lib/format";

export async function generateMetadata({ params }: { params: Promise<{ country: string }> }): Promise<Metadata> {
  const { country } = await params;
  if (decodeURIComponent(country) !== DEMO_COUNTRY) return { title: "국가를 찾지 못했어요" };
  return {
    title: "호주 여행기",
    description: "호주 멜버른 여행기 — 전체 계획과 날짜별 기록",
    alternates: { canonical: `/${DEMO_COUNTRY}` },
  };
}

export default async function CountryIndexPage({ params }: { params: Promise<{ country: string }> }) {
  const { country } = await params;
  if (decodeURIComponent(country) !== DEMO_COUNTRY) notFound();
  const state = getDemoTrip();
  const hub = buildHub(state);
  const toc = hub.toc;

  return (
    <main className="mx-auto max-w-3xl px-4 pb-20 pt-6 md:px-6">
      <nav aria-label="breadcrumb" className="text-xs" style={{ color: "var(--muted)" }}>
        <a href="/" className="inline-flex min-h-11 items-center hover:underline">홈</a> <span aria-hidden>›</span> <span className="font-bold" style={{ color: "var(--ink)" }}>호주</span>
      </nav>
      <h1 className="mt-2 font-serif text-3xl font-extrabold tracking-tight">호주 여행기</h1>
      <p className="mt-1 text-sm" style={{ color: "var(--muted)" }}>도시별로 나눈 여행기예요.</p>

      <section className="card mt-5 p-5">
        <a href={`/${hub.country.slug}/${hub.city.slug}`} className="font-serif text-2xl font-extrabold underline-offset-4 hover:underline">
          멜버른 →
        </a>
        <p className="mt-1 text-sm" style={{ color: "var(--muted)" }}>
          여행기 {toc.length}편이에요. 첫 여행은 {hub.title} ({hub.datesLabel}).
        </p>
        <ul className="mt-3 grid gap-1 text-sm sm:grid-cols-2">
          <li><a className="font-bold underline underline-offset-2" href={hub.basePath}>{hub.title} 전체 계획 · 동선 요약</a></li>
          {toc.map((t) => (
            <li key={t.no}><a className="flex min-h-11 flex-wrap items-center gap-x-2 gap-y-1 rounded-lg px-2 py-2 transition hover:bg-[var(--paper)] focus-visible:outline-2 focus-visible:outline-[var(--coral)]" href={t.href} aria-label={`${t.no}일차 ${t.title} 여행기 열기`}><span className="rounded-full bg-[var(--paper)] px-2 py-0.5 text-xs font-bold ring-1 ring-[var(--line)]">{t.no}일차</span><span>{t.title}</span><span className="ml-auto text-xs" style={{ color: "var(--muted)" }}>{shortDate(t.date)}</span></a></li>
          ))}
        </ul>
      </section>
    </main>
  );
}
