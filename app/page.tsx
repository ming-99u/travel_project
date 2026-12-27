import type { Metadata } from "next";
import InfographicSvg from "@/components/InfographicSvg";
import AdSlot from "@/components/AdSlot";
import Importer from "@/components/Importer";
import { DEMO_APP_PATH, DEMO_HUB_PATH, getDemoTrip } from "@/lib/data/trip";
import { buildInfographicModel } from "@/lib/infographic/model";
import { longDate, tripNights } from "@/lib/format";

export const metadata: Metadata = {
  title: "트립모아 — 여행 전용 플랫폼 · 계획부터 동선지도·여행 블로그까지",
  description:
    "여행 전용 플랫폼 트립모아. 한눈에 설계하는 여행 계획과 공유, 지출·예약 관리, 동선 한 장 인포그래픽, 그리고 계획이 그대로 이어지는 날짜별 여행 블로그까지.",
  alternates: { canonical: "/" },
};

const FEATURES = [
  {
    no: "01",
    title: "한눈에 보는 한 페이지 여행 설계",
    text: "좌측 일차·구간·숙소 타임라인, 우측 실제 지도(OpenStreetMap) 동선과 번호 핀, 하단 항공·이동·비용·숙박·체크리스트 요약 바. 한 화면에서 바로 편집하고 저장돼요.",
  },
  {
    no: "02",
    title: "지도에서 검색하고, 후기까지 찾아보며 일정 추가",
    text: "검색창에 장소 이름을 치면 실제 지도 검색 결과가 나오고, 결과를 누르면 원하는 일차·시간에 핀과 일정으로 바로 저장돼요. 장소마다 네이버 블로그 후기·맛집·일정 참고자료와 구글 지도를 바로 열어볼 수 있어요.",
  },
  {
    no: "03",
    title: "비용 관리 · N빵 정산",
    text: "예산 대비 실지출, KRW·AUD·EUR 등 통화 환산, 카테고리별·일자별·결제자별 합계, 인원별 N빵, 결제 여부 체크까지. 지출 내역은 D1에 바로 저장돼요.",
  },
  {
    no: "04",
    title: "개인정보 자동 제외 여행 전체 공유",
    text: "공유 링크를 켜면 한 페이지 여행 설계가 읽기 전용 주소(/s/…)로 공개돼요. 예약번호·PNR·전화·이메일·개인 메모·지출 내역은 자동으로 빠지고 남은 문장도 마스킹해요.",
  },
  {
    no: "05",
    title: "여행별 무제한 블로그 글 · 개별 공유",
    text: "여행 하나에서 글을 원하는 만큼 쓰고 임시저장·공개해요. 글이마다 /blog/<여행>/<글> 주소가 생기고 이전·다음 시리즈 내비게이션과 제휴 대가성 문구를 지원해요.",
  },
  {
    no: "06",
    title: "동선 한 장 인포그래픽 · 가로/세로 PNG",
    text: "도시 목록·번호 핀 지도·이동수단별 색상 동선·구간 이동시간·항공 카드·함께하는 기간 바를 한 장으로 자동 생성해요. 가로 에디토리얼과 모바일 공유용 세로형, 사진 켜기/끄기를 지원해요.",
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
        <nav className="flex flex-wrap items-center gap-1 text-sm">
          <a href="/app" className="rounded-full bg-[var(--ink)] px-3 py-1.5 font-bold text-white">내 여행</a>
          <a href="/blog" className="rounded-full px-3 py-1.5 font-bold hover:bg-white">여행 블로그</a>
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
              TRAVEL-ONLY PLATFORM · PLAN → ROUTE MAP → JOURNAL
            </p>
            <h1 className="mt-3 font-serif text-4xl font-extrabold leading-[1.18] tracking-tight md:text-[2.9rem]">
              계획 짤 때 쓴 일정이 그대로,
              <br />
              <span style={{ color: "var(--title)" }}>동선지도와 날짜별 여행기</span>가 됩니다.
            </h1>
            <p className="mt-4 max-w-xl text-[15px] leading-relaxed" style={{ color: "var(--muted)" }}>
              들어와서 <b>내 여행을 설계하고 저장</b>하세요. 지도에서 검색하며 일정을 추가하면 <b>한눈에 보는 한 페이지</b>로 정리되고, 비용·예약·체크리스트를 채운 뒤 개인정보를 뺀 링크로 공유하거나 <b>여행 블로그 글</b>을 원하는 만큼 공개할 수 있어요.
            </p>
            <div className="mt-6 flex flex-wrap gap-2">
              <a href="/app" className="btn-primary">내 여행 설계 시작하기 — 로그인 없이 바로</a>
              <a href={DEMO_APP_PATH} className="btn-ghost">샘플 여행 플래너 열기 — 멜버른 7박 8일</a>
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
                <b style={{ color: "var(--ink)" }}>V2에서 새로 생긴 것</b>
                <br />· <a className="underline" href="/app">내 여행</a> — 게스트 세션으로 새 여행 만들기 · 샘플 복제 · 안(Option) 복제/비교/전환
                <br />· 한눈에(한 페이지 설계: 타임라인 + 실제 지도 + 하단 요약) · 지도/검색으로 장소 추가
                <br />· 비용: 통화 환산 · 일자별 · N빵 · 결제 여부 · 여행 전체 공유(/s/…) · 여행 블로그 글(/blog/…)
                <br />· 예약 민감정보 분리 저장(tp_booking_secrets) · 공유 시 자동 제외/마스킹 · 제휴 대가성 배지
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

        <AdSlot slot="home" className="mt-12" />

        {/* 임포터 */}
        <section className="mt-16">
          <Importer />
        </section>
      </main>

      <footer className="border-t border-[var(--line)]">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-6 text-xs md:px-6" style={{ color: "var(--muted)" }}>
          <p>트립모아 · 여행 전용 플랫폼 — 계획·공유·지출·예약·여행 블로그</p>
          <p>지도 배경: Natural Earth (공개 도메인) · 사진·예약번호는 공개 페이지에 들어가지 않아요</p>
        </div>
      </footer>
    </>
  );
}
