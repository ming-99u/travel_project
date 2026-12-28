import type { Metadata } from "next";
import InfographicSvg from "@/components/InfographicSvg";
import BackButton from "@/components/BackButton";
import { DEMO_APP_PATH, DEMO_HUB_PATH, getDemoTrip } from "@/lib/data/trip";
import { loginUrlFor } from "@/lib/access";
import { buildInfographicModel } from "@/lib/infographic/model";
import { longDate, tripNights } from "@/lib/format";
import { AffiliateInline } from "@/components/AffiliateSlot";
import { adminDayAffiliateLinks, adminStayAffiliateLinks } from "@/lib/monetization";

export const metadata: Metadata = {
  title: "샘플 여행 미리보기",
  description: "로그인 없이 보는 샘플 여행 계획. 일정·숙소·동선 한 장을 읽기 전용으로 둘러보고, 마음에 들면 복사해서 내 여행으로 시작하세요.",
  alternates: { canonical: "/sample" },
};

/**
 * 샘플 읽기 전용 미리보기 (사용성 감사 후속 #1)
 * 게스트도 로그인 게이트 없이 계획 내용을 볼 수 있다. 편집·복제만 로그인.
 */
export default function SamplePreviewPage() {
  const trip = getDemoTrip();
  const model = buildInfographicModel(trip, { preset: "og", template: "ivory-editorial", watermark: false });
  const nights = tripNights(trip.trip.startDate, trip.trip.endDate);
  const days = trip.days.slice().sort((a, b) => a.no - b.no);
  const cloneHref = loginUrlFor(DEMO_APP_PATH);

  return (
    <main className="mx-auto w-full max-w-5xl px-4 pb-28 pt-5 md:px-6 md:pb-16">
      <BackButton fallback="/" label="홈" />
      <nav aria-label="breadcrumb" className="flex flex-wrap items-center gap-1.5 text-xs" style={{ color: "var(--muted)" }}>
        <a href="/" className="inline-flex min-h-11 items-center underline-offset-2 hover:underline">홈</a>
        <span aria-hidden>›</span>
        <span className="font-bold" style={{ color: "var(--ink)" }}>샘플 미리보기</span>
      </nav>

      <header className="mt-2">
        <p className="text-xs font-extrabold tracking-[0.16em]" style={{ color: "var(--coral)" }}>
          읽기 전용 미리보기 · 로그인 없이 볼 수 있어요
        </p>
        <h1 className="mt-2 font-serif text-3xl font-extrabold leading-tight tracking-tight md:text-4xl">{trip.trip.title}</h1>
        <p className="mt-2 text-sm" style={{ color: "var(--muted)" }}>
          {longDate(trip.trip.startDate)} ~ {longDate(trip.trip.endDate)} · {nights}박 {days.length}일 · {trip.trip.tagline}
        </p>
        <p className="mt-1 text-xs" style={{ color: "var(--muted)" }}>
          비식별 샘플이에요. 실제 예약번호·실명은 들어 있지 않아요. 편집하려면 복사해서 내 여행으로 시작하세요.
        </p>
      </header>

      <figure className="card mt-5 overflow-hidden p-2">
        <div className="overflow-hidden rounded-xl">
          <InfographicSvg model={model} idPrefix="sample" ariaLabel={`${trip.trip.title} 동선 한 장 미리보기`} />
        </div>
        <figcaption className="px-2 pb-1 pt-2 text-xs" style={{ color: "var(--muted)" }}>
          계획에서 자동 생성된 동선 한 장
        </figcaption>
      </figure>

      <section className="mt-10" aria-labelledby="sample-days-title">
        <h2 id="sample-days-title" className="font-serif text-2xl font-extrabold tracking-tight">일자별 일정</h2>
        <ol className="mt-3 grid gap-3">
          {days.map((d) => (
            <li key={d.id} className="card group relative p-4 transition hover:border-[var(--coral)] hover:shadow-md focus-within:border-[var(--coral)] active:scale-[0.995]">
              <a
                href={`${DEMO_HUB_PATH}/day/${d.no}`}
                className="absolute inset-0 rounded-[1.25rem] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--coral)]"
                aria-label={`${d.no}일차 ${d.title} 여행기 열기`}
              />
              <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
                <span className="rounded-full bg-[var(--ink)] px-2 py-0.5 text-xs font-bold text-white">{d.no}일차</span>
                <b>{d.title}</b>
                <span className="text-xs" style={{ color: "var(--muted)" }}>{d.date} · {d.stay} 숙박</span>
              </div>
              {d.summary ? <p className="mt-1 text-sm" style={{ color: "var(--muted)" }}>{d.summary}</p> : null}
              <ul className="mt-2 space-y-1 text-sm">
                {d.items.filter((it) => it.isPublic).map((it) => (
                  <li key={it.id} className="flex gap-2">
                    <span className="w-28 shrink-0 break-words text-xs leading-5" style={{ color: "var(--muted)" }}>{it.time}</span>
                    <span>{it.text}</span>
                  </li>
                ))}
              </ul>
              <AffiliateInline
                links={adminDayAffiliateLinks(
                  { no: d.no, title: d.title, summary: d.summary, routeText: d.route, stay: d.stay },
                  { isOperatorTrip: true },
                )}
              />
            </li>
          ))}
        </ol>
      </section>

      {trip.stays.length > 0 ? (
        <section className="mt-10" aria-labelledby="sample-stays-title">
          <h2 id="sample-stays-title" className="font-serif text-2xl font-extrabold tracking-tight">숙소</h2>
          <ul className="mt-3 grid gap-3 md:grid-cols-2">
            {trip.stays.map((s) => (
              <li key={s.id} className="card p-4">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <b>{s.namePublic}</b>
                  <span className="text-xs" style={{ color: "var(--muted)" }}>{s.period} · {s.nights}박</span>
                </div>
                <p className="mt-0.5 text-xs" style={{ color: "var(--muted)" }}>{s.area}</p>
                {s.publicNote ? <p className="mt-1.5 text-sm">{s.publicNote}</p> : null}
                <AffiliateInline
                  label={`${s.area} 숙소 예약하기`}
                  links={adminStayAffiliateLinks(s.area, { isOperatorTrip: true })}
                />
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section className="card mt-10 p-5 text-center">
        <h2 className="font-serif text-xl font-extrabold">이 동선으로 내 여행을 시작해 볼까요?</h2>
        <p className="mt-1 text-sm" style={{ color: "var(--muted)" }}>
          로그인하면 샘플을 복사해 날짜·일정·예산을 내 여행에 맞게 바꿀 수 있어요.
        </p>
        <div className="mt-4 flex flex-wrap justify-center gap-2">
          <a href={cloneHref} className="btn-primary inline-flex min-h-11 items-center">로그인하고 복사해서 시작하기</a>
          <a href={DEMO_HUB_PATH} className="btn-ghost inline-flex min-h-11 items-center">공개 여행기 보기</a>
        </div>
      </section>

      {/* 모바일 엄지 영역 고정 CTA */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-[var(--line)] bg-white/95 p-3 backdrop-blur md:hidden" style={{ paddingBottom: "calc(0.75rem + env(safe-area-inset-bottom))" }}>
        <a href={cloneHref} className="btn-primary flex min-h-12 w-full items-center justify-center">이 동선으로 내 여행 시작</a>
      </div>
    </main>
  );
}
