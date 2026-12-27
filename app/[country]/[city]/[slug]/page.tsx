import type { Metadata } from "next";
import { notFound } from "next/navigation";
import InfographicSvg from "@/components/InfographicSvg";
import PngDownloadButton from "@/components/PngDownloadButton";
import { AffiliateBadge, AffiliateInline } from "@/components/AffiliateSlot";
import AdSlot from "@/components/AdSlot";
import { adminDayAffiliateLinks, adminStayAffiliateLinks } from "@/lib/monetization";
import JsonLd from "@/components/JsonLd";
import { DEMO_APP_PATH, DEMO_CITY, DEMO_COUNTRY, DEMO_TRIP_SLUG, getDemoTrip } from "@/lib/data/trip";
import { loginUrlFor } from "@/lib/access";
import { buildHub } from "@/lib/public/build";
import { buildInfographicModel } from "@/lib/infographic/model";
import { PRESETS, TEMPLATES, type TemplateKey } from "@/lib/infographic/templates";
import { monthDay, shortDate, weekdayKo } from "@/lib/format";

interface Params {
  country: string;
  city: string;
  slug: string;
}

function matchDemo(params: Params): boolean {
  return (
    decodeURIComponent(params.country) === DEMO_COUNTRY &&
    decodeURIComponent(params.city) === DEMO_CITY &&
    decodeURIComponent(params.slug) === DEMO_TRIP_SLUG
  );
}

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const p = await params;
  if (!matchDemo(p)) return { title: "여행기를 찾지 못했어요" };
  const state = getDemoTrip();
  const hub = buildHub(state);
  const path = hub.basePath;
  return {
    title: `${hub.heading} | ${hub.title}`,
    description: `${hub.title} ${hub.datesLabel}. ${hub.intro}`.slice(0, 155),
    alternates: { canonical: path },
    openGraph: {
      type: "article",
      title: hub.heading,
      description: hub.tagline,
      url: path,
    },
  };
}

export default async function HubPage({ params }: { params: Promise<Params> }) {
  const p = await params;
  if (!matchDemo(p)) notFound();

  const state = getDemoTrip();
  const hub = buildHub(state);
  const templateKey = (state.hero?.templateKey as TemplateKey) || "ivory-editorial";
  const tpl = TEMPLATES[templateKey] ?? TEMPLATES["ivory-editorial"];
  const preset = PRESETS.editorial;
  const model = buildInfographicModel(state, { template: templateKey, preset: "editorial" });
  const base = hub.basePath;
  const canonical = `${process.env.NEXT_PUBLIC_SITE_URL || "https://travel.mmiinngg.com"}${base}`;

  const jsonLd = [
    {
      "@context": "https://schema.org",
      "@type": "Blog",
      name: `${hub.handle} 여행기`,
      url: canonical,
      inLanguage: "ko-KR",
      about: `${hub.city.name} ${hub.title}`,
    },
    {
      "@context": "https://schema.org",
      "@type": "ItemList",
      name: hub.heading,
      itemListElement: hub.toc.map((t) => ({
        "@type": "ListItem",
        position: t.no,
        url: `${canonical}/day/${t.no}`,
        name: `${t.no}일차 · ${t.title}`,
      })),
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { name: "홈", item: process.env.NEXT_PUBLIC_SITE_URL || "https://travel.mmiinngg.com" },
        { name: hub.country.name, item: canonical.replace(/\/[^/]+\/[^/]+$/, `/${hub.country.slug}`) },
        { name: hub.city.name, item: canonical.replace(/\/[^/]+$/, "") },
        { name: hub.title, item: canonical },
      ].map((b, i) => ({ "@type": "ListItem", position: i + 1, name: b.name, item: b.item })),
    },
  ];

  return (
    <main className="mx-auto max-w-5xl px-4 pb-20 pt-5 md:px-6">
      <JsonLd data={jsonLd} />
      <nav aria-label="breadcrumb" className="flex flex-wrap items-center gap-1.5 text-xs" style={{ color: "var(--muted)" }}>
        <a href="/" className="underline-offset-2 hover:underline">홈</a>
        <span aria-hidden>›</span>
        <a href={`/${hub.country.slug}`} className="underline-offset-2 hover:underline">{hub.country.name}</a>
        <span aria-hidden>›</span>
        <a href={`/${hub.country.slug}/${hub.city.slug}`} className="underline-offset-2 hover:underline">{hub.city.name}</a>
        <span aria-hidden>›</span>
        <span>{hub.title}</span>
        <span aria-hidden>›</span>
        <span className="font-bold" style={{ color: "var(--ink)" }}>전체 계획</span>
      </nav>

      <header className="mt-3">
        <p className="text-xs font-extrabold tracking-[0.16em]" style={{ color: "var(--coral)" }}>
          {hub.country.name} · {hub.city.name} · 전체 계획 + 일자별 여행기 {hub.toc.length}편
        </p>
        <h1 className="mt-2 font-serif text-3xl font-extrabold leading-tight tracking-tight md:text-4xl">{hub.heading}</h1>
        <p className="mt-2 text-sm" style={{ color: "var(--muted)" }}>
          {hub.datesLabel} · {hub.party}
        </p>
      </header>

      <div className="mt-5">
        <AffiliateBadge show />
      </div>

      {hub.intro ? <p className="mx-auto mb-6 max-w-3xl text-[15px] leading-relaxed">{hub.intro}</p> : null}

      {/* 동선지도 인포그래픽 */}
      <figure className="card overflow-hidden p-2">
        <div className="overflow-hidden rounded-xl">
          <InfographicSvg model={model} idPrefix="hub" svgId="hub-infographic" ariaLabel={`${hub.title} 동선지도 인포그래픽`} />
        </div>
        <figcaption className="flex flex-wrap items-center justify-between gap-2 px-2 pb-1 pt-2 text-xs" style={{ color: "var(--muted)" }}>
          <span>{hub.title} 동선지도 · 템플릿 {tpl.name} · {preset.outW}×{preset.outH}</span>
          <PngDownloadButton
            svgId="hub-infographic"
            filename={`${hub.handle}-${hub.seriesSlug}-route-${templateKey}.png`}
            width={preset.outW}
            height={preset.outH}
            background={tpl.bg}
          />
        </figcaption>
      </figure>

      {/* 요약 칩 */}
      <ul className="mt-4 flex flex-wrap gap-2 text-sm">
        {[
          `${hub.summary.days}일 ${hub.summary.nights}박`,
          `이동: ${hub.summary.modes.join(" · ") || "미정"}`,
          `숙소 ${hub.summary.stays}곳`,
          `일정 ${state.days.reduce((a, d) => a + d.items.length, 0)}개`,
        ].map((c) => (
          <li key={c} className="rounded-full bg-white px-3 py-1 font-bold shadow-sm ring-1 ring-[var(--line)]">{c}</li>
        ))}
      </ul>

      {/* 일정 표 */}
      <section className="mt-10" aria-labelledby="itinerary-title">
        <h2 id="itinerary-title" className="font-serif text-2xl font-extrabold tracking-tight">일정 한눈에 보기</h2>
        <p className="mt-1 text-xs" style={{ color: "var(--muted)" }}>날짜를 누르면 그날의 여행기로 이동해요.</p>
        <div className="card mt-3 hidden overflow-x-auto md:block">
          <table className="trip-table">
            <thead>
              <tr>
                <th>날짜</th>
                <th>일차</th>
                <th>제목</th>
                <th>주요 일정</th>
                <th>숙박</th>
              </tr>
            </thead>
            <tbody>
              {hub.itineraryTable.map((row) => (
                <tr key={row.no}>
                  <td className="whitespace-nowrap">{monthDay(row.date)}({row.weekday})</td>
                  <td className="whitespace-nowrap">
                    <a href={row.href} className="rounded-full bg-[var(--ink)] px-2 py-0.5 text-xs font-bold text-white">
                      {row.no}일차
                    </a>
                  </td>
                  <td className="min-w-40 font-bold">
                    <a href={row.href} className="underline-offset-2 hover:underline">{row.title}</a>
                  </td>
                  <td className="min-w-56 text-xs" style={{ color: "var(--muted)" }}>
                    {row.highlights}
                    <AffiliateInline
                      links={adminDayAffiliateLinks(
                        { no: row.no, title: row.title, highlights: row.highlights, stay: row.stay },
                        { isOperatorTrip: true },
                      )}
                    />
                  </td>
                  <td className="whitespace-nowrap text-xs">{row.stay}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <ul className="mt-3 grid gap-2 md:hidden">
          {hub.itineraryTable.map((row) => (
            <li key={row.no} className="card p-3">
              <a href={row.href} className="block">
                <span className="text-xs" style={{ color: "var(--muted)" }}>{monthDay(row.date)}({row.weekday})</span>{" "}
                <span className="rounded-full bg-[var(--ink)] px-1.5 py-0.5 text-[11px] font-bold text-white">{row.no}일차</span>
                <b className="ml-1.5">{row.title}</b>
                <p className="mt-1 text-xs" style={{ color: "var(--muted)" }}>{row.highlights}</p>
                <p className="mt-1 text-xs">숙박 · {row.stay}</p>
              </a>
              <AffiliateInline
                links={adminDayAffiliateLinks(
                  { no: row.no, title: row.title, highlights: row.highlights, stay: row.stay },
                  { isOperatorTrip: true },
                )}
              />
            </li>
          ))}
        </ul>
      </section>

      {/* 숙소 비교 표 */}
      {hub.staysTable.length > 0 ? (
        <section className="mt-10" aria-labelledby="stays-title">
          <h2 id="stays-title" className="font-serif text-2xl font-extrabold tracking-tight">숙소 비교</h2>
          <div className="card mt-3 hidden overflow-x-auto md:block">
            <table className="trip-table">
              <thead>
                <tr>
                  <th>숙소</th>
                  <th>기간</th>
                  <th>박</th>
                  <th>지역</th>
                  <th>특징</th>
                </tr>
              </thead>
              <tbody>
                {hub.staysTable.map((s) => (
                  <tr key={s.name}>
                    <td className="font-bold">{s.name}</td>
                    <td className="whitespace-nowrap">{s.period}</td>
                    <td className="whitespace-nowrap">{s.nights}박</td>
                    <td className="whitespace-nowrap">{s.area}</td>
                    <td>
                      <div className="flex flex-wrap gap-1">
                        {s.features.map((f) => (
                          <span key={f} className="rounded-full bg-[var(--paper)] px-2 py-0.5 text-xs">{f}</span>
                        ))}
                      </div>
                      {s.note ? <p className="mt-1 text-xs" style={{ color: "var(--muted)" }}>{s.note}</p> : null}
                      <AffiliateInline
                        label={`${s.area} 숙소 예약하기`}
                        links={adminStayAffiliateLinks(s.area, { isOperatorTrip: true })}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <ul className="mt-3 grid gap-2 md:hidden">
            {hub.staysTable.map((s) => (
              <li key={s.name} className="card p-3">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <b>{s.name}</b>
                  <span className="text-xs" style={{ color: "var(--muted)" }}>{s.period} · {s.nights}박</span>
                </div>
                <p className="mt-0.5 text-xs" style={{ color: "var(--muted)" }}>{s.area}</p>
                <div className="mt-1.5 flex flex-wrap gap-1">
                  {s.features.map((f) => (
                    <span key={f} className="rounded-full bg-[var(--paper)] px-2 py-0.5 text-xs">{f}</span>
                  ))}
                </div>
                {s.note ? <p className="mt-1.5 text-xs" style={{ color: "var(--muted)" }}>{s.note}</p> : null}
                <AffiliateInline
                  label={`${s.area} 숙소 예약하기`}
                  links={adminStayAffiliateLinks(s.area, { isOperatorTrip: true })}
                />
              </li>
            ))}
          </ul>
          <p className="mt-1.5 text-xs" style={{ color: "var(--muted)" }}>숙소 이름은 공개용 별칭이에요. 실제 예약 이름·예약번호는 공개하지 않아요.</p>
        </section>
      ) : null}

      {/* 공개 체크리스트 */}
      {hub.checklist.length > 0 ? (
        <section className="mt-10" aria-labelledby="checklist-title">
          <h2 id="checklist-title" className="font-serif text-2xl font-extrabold tracking-tight">출발 전 챙길 것</h2>
          <div className="mt-3 grid gap-3 md:grid-cols-2">
            {hub.checklist.map((g) => (
              <article key={g.group} className="card p-4">
                <h3 className="text-sm font-extrabold">{g.group}</h3>
                <ul className="mt-2 space-y-1.5 text-sm">
                  {g.items.map((it) => (
                    <li key={it} className="flex gap-2">
                      <span aria-hidden>☐</span>
                      <span>{it}</span>
                    </li>
                  ))}
                </ul>
              </article>
            ))}
          </div>
        </section>
      ) : null}

      {/* 제휴 링크는 별도 섹션 없이 일정·숙소 영역 안에 인라인으로만 붙인다 (관리자 공개 여행 한정) */}
      <AdSlot slot="hub" className="my-6" />

      {/* 시리즈 목차 */}
      <section className="mt-10" aria-labelledby="toc-title">
        <h2 id="toc-title" className="font-serif text-2xl font-extrabold tracking-tight">{hub.title} 여행기 목차</h2>
        <ol className="card mt-3 divide-y divide-[var(--line)]">
          <li className="flex flex-wrap items-center gap-2 px-4 py-3 text-sm">
            <span className="rounded-full bg-[var(--ink)] px-2 py-0.5 text-xs font-bold text-white">전체</span>
            <b>전체 계획 · 동선 요약</b>
            <span className="text-xs" style={{ color: "var(--muted)" }}>지금 보고 있는 글</span>
          </li>
          {hub.toc.map((t) => (
            <li key={t.no} className="px-4 py-3 text-sm">
              <a href={t.href} className="flex flex-wrap items-center gap-2 hover:underline">
                <span className="rounded-full bg-[var(--paper)] px-2 py-0.5 text-xs font-bold">{t.no}일차</span>
                <b>{t.no}일차</b>
                <span>{t.title}</span>
                <span className="ml-auto text-xs" style={{ color: "var(--muted)" }}>{shortDate(t.date)}</span>
              </a>
            </li>
          ))}
        </ol>
      </section>

      <section className="card mt-10 p-5 text-center">
        <h2 className="font-serif text-xl font-extrabold">이 동선으로 내 여행을 시작해 볼까요?</h2>
        <p className="mt-1 text-sm" style={{ color: "var(--muted)" }}>로그인하면 이 계획을 복사해 내 여행으로 바꿀 수 있어요. 원본은 그대로 남아요.</p>
        <div className="mt-4 flex flex-wrap justify-center gap-2">
          <a href={loginUrlFor(DEMO_APP_PATH)} className="btn-primary inline-flex min-h-11 items-center">이 동선으로 내 여행 시작</a>
          <a href="/sample" className="btn-ghost inline-flex min-h-11 items-center">샘플 미리보기</a>
        </div>
      </section>

      <footer className="mt-10 border-t border-[var(--line)] pt-4 text-xs" style={{ color: "var(--muted)" }}>
        <p>{state.trip.note}</p>
        <p className="mt-1">
          발행{hub.publishedAt ? ` · ${hub.publishedAt.slice(0, 10)}` : ""} · 지도 배경 Natural Earth (public domain) · 이동 시간은 대략치예요.
        </p>
        <p className="mt-1">
          <a href={`/${hub.country.slug}/${hub.city.slug}`} className="underline-offset-2 hover:underline">{hub.city.name} 여행기 목록</a> ·{" "}
          <a href="/" className="underline-offset-2 hover:underline">트래블모아 홈</a>
        </p>
      </footer>

      {/* 모바일 엄지 영역 고정 복제 CTA */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-[var(--line)] bg-white/95 p-3 backdrop-blur md:hidden" style={{ paddingBottom: "calc(0.75rem + env(safe-area-inset-bottom))" }}>
        <a href={loginUrlFor(DEMO_APP_PATH)} className="btn-primary flex min-h-12 w-full items-center justify-center">이 동선으로 내 여행 시작</a>
      </div>
    </main>
  );
}
