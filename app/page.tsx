import type { Metadata } from "next";
import InfographicSvg from "@/components/InfographicSvg";
import AdSlot from "@/components/AdSlot";
import Importer from "@/components/Importer";
import { DEMO_APP_PATH, DEMO_HUB_PATH, getDemoTrip } from "@/lib/data/trip";
import { buildInfographicModel } from "@/lib/infographic/model";
import { longDate, tripNights } from "@/lib/format";

export const metadata: Metadata = {
  title: "트래블모아 — 여행 전용 플랫폼 · 계획부터 동선지도·여행 블로그까지",
  description:
    "여행 전용 플랫폼 트래블모아. 한눈에 설계하는 여행 계획과 공유, 지출·예약 관리, 동선 한 장 인포그래픽, 그리고 계획이 그대로 이어지는 날짜별 여행 블로그까지.",
  alternates: { canonical: "/" },
};

const QUICK_ACTIONS = [
  { href: "/app", label: "새 여행 만들기", hint: "로그인하고 바로 시작" },
  { href: DEMO_APP_PATH, label: "샘플 플래너 열기", hint: "멜버른 7박 8일 그대로 복제" },
  { href: "#shared", label: "공유한 여행 둘러보기", hint: "카드로 보는 공개 여행기" },
  { href: "#import", label: "계획 불러오기", hint: "파일·JSON 가져오기" },
];

const BENTO = [
  {
    size: "lg",
    title: "동선 한 장",
    text: "도시 목록, 번호 핀 지도, 이동수단별 색상 동선, 구간 이동시간, 항공 카드까지. 계획 데이터에서 한 장 이미지로 자동 생성해요. 가로·세로 PNG, 사진 켜기/끄기 지원.",
    href: `${DEMO_APP_PATH}?tab=map`,
    cta: "인포그래픽 만들기",
  },
  {
    size: "sm",
    title: "지도에서 검색해 일정 추가",
    text: "장소를 검색해 원하는 일차·시간에 핀으로 저장하고, 네이버 블로그 후기·맛집·코스 참고자료를 바로 열어봐요.",
    href: DEMO_APP_PATH,
    cta: "플래너에서 해보기",
  },
  {
    size: "sm",
    title: "지출·예약·체크리스트",
    text: "예산 대비 실지출, 통화 환산, N빵 정산, 예약 상태와 준비물을 여행 안에서 함께 관리해요.",
    href: DEMO_APP_PATH,
    cta: "샘플로 확인하기",
  },
  {
    size: "md",
    title: "개인정보를 뺀 공유 링크",
    text: "예약번호·연락처·개인 메모·지출은 자동으로 빠지고, 읽기 전용 링크로 동행과 계획을 나눠요.",
    href: DEMO_HUB_PATH,
    cta: "공개 여행기 보기",
  },
  {
    size: "md",
    title: "계획이 이어지는 여행 블로그",
    text: "여행 하나에서 날짜별 글을 원하는 만큼 쓰고 공개해요. 계획이 기록이 되고, 기록이 다음 여행의 참고가 돼요.",
    href: "/blog",
    cta: "여행 블로그 열기",
  },
] as const;

const STEPS = [
  { title: "설계하기", text: "도시와 날짜를 정하고, 지도에서 검색하며 일정을 채워요." },
  { title: "한눈에 보기", text: "동선 한 장으로 전체 흐름을 확인하고 이미지로 공유해요." },
  { title: "기록으로 남기기", text: "다녀온 뒤 날짜별 여행기로 공개하고 다음 여행에 복제해요." },
];

export default function HomePage() {
  const trip = getDemoTrip();
  const ogModel = buildInfographicModel(trip, { preset: "og", template: "ivory-editorial", watermark: false });
  const nights = tripNights(trip.trip.startDate, trip.trip.endDate);
  const days = trip.days.slice().sort((a, b) => a.no - b.no);
  const routeCities = trip.segments
    .filter((s) => s.kind === "stay")
    .map((s) => s.title)
    .filter((v, i, arr) => i === 0 || v !== arr[i - 1]);

  return (
    <div className="home">
      <header className="home-header">
        <div className="home-shell home-header-inner">
          <a href="/" className="home-logo" aria-label="트래블모아 홈">
            트래블모아
          </a>
          <nav className="home-nav" aria-label="주요 메뉴">
            <a href="#shared">공유한 여행</a>
            <a href="/blog">여행 블로그</a>
            <a href={DEMO_APP_PATH}>샘플 플래너</a>
            <a href="#import">불러오기</a>
          </nav>
          <a href="/login?next=/app" className="home-nav-login">로그인</a>
          <a href="/app" className="home-cta">내 여행 시작하기</a>
        </div>
      </header>

      <main className="home-shell">
        {/* Hero — 실제 결과물(동선 한 장)을 먼저 보여준다 */}
        <section className="home-hero" aria-labelledby="home-title">
          <div className="home-hero-copy">
            <p className="home-eyebrow">여행 전용 플랫폼</p>
            <h1 id="home-title">
              여행 계획,
              <br />
              한눈에 설계하고
              <br />
              한 장으로 공유하세요.
            </h1>
            <p className="home-lead">
              지도에서 검색하며 일정을 채우면 동선 한 장 인포그래픽이 자동으로 만들어져요.
              지출·예약 관리부터 날짜별 여행 블로그까지, 계획이 그대로 기록으로 이어집니다.
            </p>
            <div className="home-hero-actions">
              <a href="/app" className="home-btn-primary">내 여행 설계 시작하기</a>
              <a href="#shared" className="home-btn-quiet">공유한 여행 보기</a>
            </div>
            <p className="home-hero-note">관리자 공개 여행은 로그인 없이 보기 · 내 여행은 로그인하고 설계</p>
          </div>

          <figure className="home-hero-visual">
            <InfographicSvg model={ogModel} idPrefix="landing" ariaLabel="멜버른 7박 8일 동선 한 장 미리보기" />
            <figcaption>
              <span>계획에서 자동 생성된 동선 한 장</span>
              <a href={`${DEMO_APP_PATH}?tab=map`}>직접 만들어보기 →</a>
            </figcaption>
          </figure>
        </section>

        {/* 빠른 시작 */}
        <section className="home-quick" aria-label="빠른 시작">
          {QUICK_ACTIONS.map((a) => (
            <a key={a.label} href={a.href} className="home-quick-item">
              <span className="home-quick-label">{a.label}</span>
              <span className="home-quick-hint">{a.hint}</span>
            </a>
          ))}
        </section>

        {/* 공유한 여행 — 카드 피드 */}
        <section id="shared" className="home-section" aria-labelledby="shared-title">
          <div className="home-section-head">
            <div>
              <h2 id="shared-title">공유한 여행</h2>
              <p>공개된 여행을 카드로 둘러보고, 마음에 드는 동선은 내 여행으로 복제해 시작하세요.</p>
            </div>
            <a href={DEMO_HUB_PATH} className="home-text-link">공개 여행기 허브 →</a>
          </div>

          <article className="home-trip-card">
            <div className="home-trip-visual" aria-hidden="true">
              <InfographicSvg model={ogModel} idPrefix="card" ariaLabel="" />
            </div>
            <div className="home-trip-body">
              <div className="home-trip-tags">
                <span className="home-tag home-tag-accent">관리자 공개 여행</span>
                <span className="home-tag">{nights}박 {days.length}일</span>
                <span className="home-tag">부부 2인</span>
              </div>
              <h3>{trip.trip.title}</h3>
              <p className="home-trip-sub">{trip.trip.tagline}</p>
              <p className="home-trip-route" aria-label="동선">
                {routeCities.map((c, i) => (
                  <span key={`${c}-${i}`}>
                    {i > 0 && <span className="home-route-arrow" aria-hidden="true">→</span>}
                    <span className="home-route-city">{c}</span>
                  </span>
                ))}
              </p>
              <dl className="home-trip-meta">
                <div>
                  <dt>기간</dt>
                  <dd>{longDate(trip.trip.startDate)} ~ {longDate(trip.trip.endDate)}</dd>
                </div>
                <div>
                  <dt>숙소</dt>
                  <dd>{trip.stays.length}곳</dd>
                </div>
                <div>
                  <dt>일정</dt>
                  <dd>{days.length}일차 기록</dd>
                </div>
              </dl>
              <p className="home-trip-note">비식별 샘플 여행이에요. 실제 예약번호·실명은 들어 있지 않아요.</p>
              <div className="home-trip-actions">
                <a href={DEMO_HUB_PATH} className="home-btn-primary">여행기 열기</a>
                <a href={DEMO_APP_PATH} className="home-btn-quiet">플래너로 복제하기</a>
              </div>
            </div>
          </article>

          <div className="home-day-row" aria-label="날짜별 여행기 카드">
            {days.map((d) => (
              <a key={d.id} href={`${DEMO_HUB_PATH}/day/${d.no}`} className="home-day-card">
                <span className="home-day-no">{d.no}일차</span>
                <span className="home-day-date">{d.date.slice(5).replace("-", "/")}</span>
                <strong>{d.title}</strong>
                <span className="home-day-stay">{d.stay} 숙박</span>
              </a>
            ))}
            <a href="/app" className="home-day-card home-day-card-cta">
              <strong>내 여행도 카드로 공유하기</strong>
              <span>계획을 만들면 이런 카드가 생겨요 →</span>
            </a>
          </div>
        </section>

        {/* 핵심 기능 — 벤토 */}
        <section className="home-section" aria-labelledby="features-title">
          <div className="home-section-head">
            <div>
              <h2 id="features-title">계획부터 기록까지, 한곳에서</h2>
              <p>여행에만 집중한 기능들이 하나의 여행 데이터로 이어져요.</p>
            </div>
          </div>
          <div className="home-bento">
            {BENTO.map((f) => (
              <article key={f.title} className={`home-bento-item home-bento-${f.size}`}>
                <h3>{f.title}</h3>
                <p>{f.text}</p>
                <a href={f.href} className="home-text-link">{f.cta} →</a>
              </article>
            ))}
          </div>
        </section>

        {/* 흐름 */}
        <section className="home-section" aria-labelledby="flow-title">
          <div className="home-section-head">
            <div>
              <h2 id="flow-title">이렇게 흘러가요</h2>
            </div>
          </div>
          <ol className="home-steps">
            {STEPS.map((s, i) => (
              <li key={s.title}>
                <span className="home-step-no" aria-hidden="true">{i + 1}</span>
                <div>
                  <h3>{s.title}</h3>
                  <p>{s.text}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>

        <AdSlot slot="home" className="home-ad" />

        <section id="import" className="home-section home-import" aria-labelledby="import-title">
          <div className="home-section-head">
            <div>
              <h2 id="import-title">이미 만든 계획이 있나요?</h2>
              <p>플래너 파일이나 JSON을 불러와 바로 이어서 설계하세요.</p>
            </div>
          </div>
          <Importer />
        </section>
      </main>

      <footer className="home-footer">
        <div className="home-shell home-footer-inner">
          <p><strong>트래블모아</strong> · 여행 전용 플랫폼</p>
          <p>계획·공유·지출·예약·여행 블로그 — 사진·예약번호는 공개 페이지에 들어가지 않아요.</p>
          <nav className="flex flex-wrap gap-x-5 gap-y-2 font-bold" aria-label="정책 문서">
            <a href="/privacy" className="underline">개인정보처리방침</a>
            <a href="/terms" className="underline">이용약관</a>
          </nav>
        </div>
      </footer>

      {/* 모바일 엄지 영역 고정 CTA */}
      <div className="home-mobile-cta" role="navigation" aria-label="빠른 시작">
        <a href="#shared" className="home-mobile-cta-sub">공유한 여행</a>
        <a href="/app" className="home-mobile-cta-main">내 여행 시작하기</a>
      </div>
    </div>
  );
}
