import type { Metadata } from "next";
import InfographicSvg from "@/components/InfographicSvg";
import Importer from "@/components/Importer";
import { DEMO_APP_PATH, DEMO_HUB_PATH, getDemoTrip } from "@/lib/data/trip";
import { buildInfographicModel } from "@/lib/infographic/model";
import { longDate, tripNights } from "@/lib/format";

export const metadata: Metadata = {
  title: "트립모아 — 여행 플래너에서 동선지도·날짜별 여행기까지",
  description:
    "계획 짤 때 쓴 일정·순서·메모가 그대로 날짜별 여행기가 됩니다. 동선지도 인포그래픽 3종 템플릿과 #0 허브 · #1~#N 일차별 시리즈로 발행하는 여행 플래너.",
  alternates: { canonical: "/" },
};

const FEATURES = [
  {
    no: "01",
    title: "동선지도 인포그래픽 자동 생성",
    text: "좌측 번호별 구간 카드, 우측 벡터 지도 위의 컬러 이동수단 경로와 소요시간 콜아웃, 하단 항공 카드·함께하는 기간 바까지. 웜 아이보리 · 다크 · 미니멀 3종 템플릿에서 고르고 PNG로 한 번에 내려받아요.",
  },
  {
    no: "02",
    title: "허브 #0 · 일차별 #1~#N 시리즈",
    text: "국가 > 도시 > 시리즈 허브(#0 전체 계획·동선 요약)가 동선지도·일정 표·숙소 비교 표·공개 체크리스트·목차를 담고, 1일차부터 N일차까지 날짜별 글이 이전/다음으로 이어져요.",
  },
  {
    no: "03",
    title: "민감정보는 애초에 분리",
    text: "예약번호·PNR·탑승객 영문명은 예약 비밀 영역에만 따로 저장하고, 공개 빌더와 인포그래픽 모델은 그 값을 아예 읽지 않아요. 제휴 링크에는 “제공받습니다” 배지가 자동으로 붙어요.",
  },
];

export default function HomePage() {
  const trip = getDemoTrip();
  const ogModel = buildInfographicModel(trip, { preset: "og", template: "ivory-editorial", watermark: false });
  const nights = tripNights(trip.trip.startDate, trip.trip.endDate);
  const dayLinks = trip.days
    .slice()
    .sort((a, b) => a.no - b.no)
    .map((d) => ({ no: d.no, title: d.title, date: d.date, href: `${DEMO_HUB_PATH}/day/${d.no}` }));

  return (
    <>
      <header className="mx-auto flex max-w-6xl items-center justify-between px-4 py-5 md:px-6">
        <a href="/" className="font-serif text-xl font-extrabold tracking-tight">
          트립모아<span className="ml-1.5 align-middle text-[11px] font-normal" style={{ color: "var(--muted)" }}>travel.mmiinngg.com</span>
        </a>
        <nav className="flex items-center gap-1 text-sm">
          <a href={DEMO_APP_PATH} className="rounded-full px-3 py-1.5 font-bold hover:bg-white">샘플 플래너</a>
          <a href={DEMO_HUB_PATH} className="rounded-full px-3 py-1.5 font-bold hover:bg-white">공개 여행기</a>
          <a href="#import" className="btn-ghost px-3 py-1.5 text-sm">불러오기</a>
        </nav>
      </header>

      <main className="mx-auto max-w-6xl px-4 pb-20 md:px-6">
        {/* Hero */}
        <section className="grid items-center gap-8 pt-4 md:grid-cols-[1.05fr_1fr] md:pt-8">
          <div>
            <p className="text-xs font-extrabold tracking-[0.18em]" style={{ color: "var(--coral)" }}>
              TRAVEL PLANNER → ROUTE MAP → DAY-BY-DAY JOURNAL
            </p>
            <h1 className="mt-3 font-serif text-4xl font-extrabold leading-[1.18] tracking-tight md:text-[2.9rem]">
              계획 짤 때 쓴 일정이 그대로,
              <br />
              <span style={{ color: "var(--title)" }}>동선지도와 날짜별 여행기</span>가 됩니다.
            </h1>
            <p className="mt-4 max-w-xl text-[15px] leading-relaxed" style={{ color: "var(--muted)" }}>
              여행을 계획(Plan)하고, 여행 중 관리(Live)하고, 동선지도 인포그래픽과 <b>국가 &gt; 도시 &gt; #0 허브 · #1~#N 일차별</b> 시리즈 블로그로 발행(Publish)까지 — 같은 데이터 하나로 이어지는 개인 여행 플래너예요.
            </p>
            <div className="mt-6 flex flex-wrap gap-2">
              <a href={DEMO_APP_PATH} className="btn-primary">샘플 여행 플래너 열기 — 멜버른 7박 8일</a>
              <a href={DEMO_HUB_PATH} className="btn-ghost">공개 여행기 허브 #0 보기</a>
            </div>

            <dl className="mt-7 grid max-w-lg grid-cols-3 gap-2 text-center">
              {[
                ["8일 7박", "일정 62개 · 팁 17개"],
                ["3 템플릿", "인포그래픽 PNG 1클릭"],
                ["#0 + #8", "허브 1 · 일차 글 8"],
              ].map(([v, k]) => (
                <div key={v} className="card px-2 py-3">
                  <dt className="font-serif text-xl font-extrabold">{v}</dt>
                  <dd className="mt-0.5 text-[11px]" style={{ color: "var(--muted)" }}>{k}</dd>
                </div>
              ))}
            </dl>
          </div>

          <figure className="card overflow-hidden p-2">
            <InfographicSvg model={ogModel} idPrefix="landing" ariaLabel="멜버른 7박 8일 동선지도 미리보기" />
            <figcaption className="flex items-center justify-between px-2 pb-1 pt-2 text-xs" style={{ color: "var(--muted)" }}>
              <span>샘플 여행의 동선지도 (OG 템플릿 미리보기)</span>
              <a href={`${DEMO_APP_PATH}?tab=map`} className="font-bold underline underline-offset-2">인포그래픽 탭에서 만들기 →</a>
            </figcaption>
          </figure>
        </section>

        {/* 샘플 여행 */}
        <section className="mt-16" aria-labelledby="sample-title">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <p className="text-xs font-extrabold tracking-[0.16em]" style={{ color: "var(--coral)" }}>SAMPLE TRIP</p>
              <h2 id="sample-title" className="mt-1 font-serif text-3xl font-extrabold tracking-tight">비식별 샘플 여행 · {trip.trip.title}</h2>
            </div>
            <p className="text-sm" style={{ color: "var(--muted)" }}>
              {longDate(trip.trip.startDate)} ~ {longDate(trip.trip.endDate)} · {nights}박 {trip.days.length}일 · 실제 예약번호·실명은 들어 있지 않은 데모예요.
            </p>
          </div>

          <div className="mt-4 grid gap-4 md:grid-cols-[1.1fr_1fr]">
            <article className="card p-5">
              <h3 className="font-serif text-2xl font-extrabold">{trip.trip.title}</h3>
              <p className="mt-0.5 text-sm" style={{ color: "var(--muted)" }}>{trip.trip.subtitle} · {trip.trip.tagline}</p>
              <div className="mt-3 flex flex-wrap gap-1.5 text-xs">
                {[`${nights}박 ${trip.days.length}일`, "이동: 렌터카 · 트램", `숙소 ${trip.stays.length}곳`, "일정 62개", "체크리스트 60항목", "예산 735만원"].map((c) => (
                  <span key={c} className="rounded-full bg-[var(--paper)] px-2.5 py-1">{c}</span>
                ))}
              </div>
              <ul className="mt-4 divide-y divide-[var(--line)] text-sm">
                {trip.days
                  .slice()
                  .sort((a, b) => a.no - b.no)
                  .map((d) => (
                    <li key={d.id} className="flex items-center gap-3 py-2">
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-extrabold text-white" style={{ background: trip.segments[Math.min(trip.segments.length - 1, d.no <= 3 ? 0 : d.no <= 5 ? 1 : 2)]?.color ?? "#e03131" }}>
                        {d.no}
                      </span>
                      <span className="w-16 shrink-0 text-xs" style={{ color: "var(--muted)" }}>{d.date.slice(5).replace("-", "/")}</span>
                      <span className="grow font-bold">{d.title}</span>
                      <span className="hidden text-xs sm:inline" style={{ color: "var(--muted)" }}>{d.stay}</span>
                    </li>
                  ))}
              </ul>
              <div className="mt-4 flex flex-wrap gap-2">
                <a href={DEMO_APP_PATH} className="btn-primary text-sm">플래너 열기</a>
                <a href={DEMO_HUB_PATH} className="btn-ghost text-sm">공개 허브 #0</a>
              </div>
            </article>

            <div className="space-y-4">
              <div className="card p-5">
                <h3 className="font-serif text-xl font-extrabold">공개 여행기 시리즈 미리보기</h3>
                <p className="mt-1 text-xs" style={{ color: "var(--muted)" }}>
                  <code>{DEMO_HUB_PATH}</code> 아래 #0 허브와 1~8일차가 이어져 있어요.
                </p>
                <ul className="mt-3 grid gap-1.5 text-sm">
                  <li>
                    <a className="font-bold underline underline-offset-2" href={DEMO_HUB_PATH}>#0 전체 계획 · 동선 요약 (허브)</a>
                  </li>
                  {dayLinks.map((d) => (
                    <li key={d.no}>
                      <a className="underline underline-offset-2" href={d.href}>
                        #{d.no} {d.no}일차 · {d.title}
                      </a>
                      <span className="ml-1.5 text-xs" style={{ color: "var(--muted)" }}>{d.date.slice(5).replace("-", "/")}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="rounded-2xl border border-dashed p-4 text-xs leading-relaxed" style={{ borderColor: "var(--line)", color: "var(--muted)" }}>
                <b style={{ color: "var(--ink)" }}>이 데모에서 확인할 수 있는 것</b>
                <br />· 플래너 7탭(일정·숙소·예약·체크리스트·예산/환율·동선지도·발행/블로그) 인라인 편집 → 브라우저 자동 저장
                <br />· 동선지도 3템플릿 전환 · 옵션 토글 · PNG 다운로드 · 대표 이미지 저장
                <br />· 예약 민감정보 분리 저장 · 공개 빌더 화이트리스트 · 제휴 링크 쿠팡 차단과 대가성 배지
              </div>
            </div>
          </div>
        </section>

        {/* 기능 3 */}
        <section className="mt-16 grid gap-4 md:grid-cols-3" aria-label="핵심 기능">
          {FEATURES.map((f) => (
            <article key={f.no} className="card p-5">
              <p className="font-serif text-sm font-extrabold" style={{ color: "var(--coral)" }}>{f.no}</p>
              <h3 className="mt-2 font-serif text-xl font-extrabold leading-snug">{f.title}</h3>
              <p className="mt-2 text-sm leading-relaxed" style={{ color: "var(--muted)" }}>{f.text}</p>
            </article>
          ))}
        </section>

        {/* 임포터 */}
        <section className="mt-16">
          <Importer />
        </section>
      </main>

      <footer className="border-t border-[var(--line)]">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-6 text-xs md:px-6" style={{ color: "var(--muted)" }}>
          <p>트립모아 · 여행 플래너 → 동선지도 → 날짜별 여행기 (1차 MVP · Next.js + Cloudflare Workers + D1)</p>
          <p>지도 배경: Natural Earth (공개 도메인) · 사진·예약번호는 공개 페이지에 들어가지 않아요</p>
        </div>
      </footer>
    </>
  );
}
