import type { Metadata } from "next";
import InfographicSvg from "@/components/InfographicSvg";
import AdSlot from "@/components/AdSlot";
import Importer from "@/components/Importer";
import HomeTabs from "@/components/HomeTabs";
import DiscoveryPanel from "@/components/DiscoveryPanel";
import SharedTripCards from "@/components/SharedTripCards";
import ResumeTrip from "@/components/ResumeTrip";
import QuickStart from "@/components/QuickStart";
import { DEMO_HUB_PATH, getDemoTrip } from "@/lib/data/trip";
import { buildInfographicModel } from "@/lib/infographic/model";
import { dateRange, dday, tripNights } from "@/lib/format";
import { ddayLabel } from "@/lib/resume";
import { affiliateSearchTemplates } from "@/lib/monetization";

export const metadata: Metadata = {
  title: "트래블모아 — 여행 전용 플랫폼 · 계획부터 동선지도·여행기까지",
  description:
    "여행 전용 플랫폼 트래블모아. 한눈에 설계하는 여행 계획과 공유, 지출·예약 관리, 동선 한 장 인포그래픽, 그리고 계획이 그대로 이어지는 날짜별 여행기까지.",
  alternates: { canonical: "/" },
};

const BENTO = [
  {
    size: "lg",
    title: "동선 한 장",
    text: "도시·동선·이동시간·항공까지, 계획이 한 장 이미지로 자동 생성돼요.",
    href: "/sample",
    cta: "샘플 동선 한 장 보기",
  },
  {
    size: "sm",
    title: "지도에서 검색해 일정 추가",
    text: "장소를 검색해 일정에 넣고, 후기·맛집 참고자료를 바로 열어봐요.",
    href: "/sample",
    cta: "샘플 일정 둘러보기",
  },
  {
    size: "sm",
    title: "계획이 이어지는 여행기",
    text: "날짜별 여행기를 쓰고 공개해요. 계획이 그대로 기록이 돼요.",
    href: "/blog",
    cta: "여행기 열기",
  },
] as const;

export default function HomePage() {
  const trip = getDemoTrip();
  const ogModel = buildInfographicModel(trip, { preset: "og", template: "ivory-editorial", watermark: false });
  const nights = tripNights(trip.trip.startDate, trip.trip.endDate);
  const days = trip.days.slice().sort((a, b) => a.no - b.no);
  const stays = trip.stays.filter((s) => s.isPublic);
  const routeCities = trip.segments
    .filter((s) => s.kind === "stay")
    .map((s) => s.title)
    .filter((v, i, arr) => i === 0 || v !== arr[i - 1]);

  const sharedPanel = (
    <>
      <ResumeTrip />
      <div className="home-panel-head">
        <h2>공유한 여행</h2>
        <p>공개된 여행을 넘겨보며 둘러보세요. 로그인 없이 볼 수 있어요.</p>
      </div>
      <SharedTripCards
        items={[
          {
            id: "admin-public",
            kind: "public",
            title: trip.trip.title,
            sub: trip.trip.tagline,
            href: DEMO_HUB_PATH,
            cta: "여행기 열기",
            tags: ["관리자 공개 여행"],
            keywords: ["멜버른", "호주", "공개", "여행기"],
            nights,
            days: days.length,
            routeCities,
            period: dateRange(trip.trip.startDate, trip.trip.endDate),
            dday: ddayLabel(dday(trip.trip.startDate), nights),
            stays: stays.length,
            cover: { src: "/home-trip-cover.png", alt: `${trip.trip.title} 동선 지도 — ${routeCities.join(" → ")}` },
          },
          {
            id: "sample",
            kind: "sample",
            title: "샘플 여행 미리보기",
            sub: "로그인 없이 일정·숙소·동선 한 장을 둘러보고, 마음에 들면 복사해서 내 여행으로 시작하세요.",
            href: "/sample",
            cta: "미리보기",
            tags: ["샘플"],
            keywords: ["멜버른", "샘플", "미리보기", "복사"],
            nights,
            days: days.length,
            routeCities,
          },
          {
            id: "create",
            kind: "create",
            title: "내 여행도 카드로 공유하기",
            sub: "계획을 만들면 동선 한 장과 이런 카드가 생겨요. 날짜별 일정은 여행 안에서 봐요.",
            href: "/app?new=1",
            cta: "여행 만들기",
            tags: ["새 여행"],
            keywords: ["만들기", "새 여행", "공유", "계획"],
            nights: null,
            days: null,
            routeCities: [],
          },
        ]}
      />
      <AdSlot slot="home" className="home-ad" />
    </>
  );

  const planPanel = (
    <>
      <section className="home-hero" aria-labelledby="home-title">
        <div className="home-hero-copy">
          <h1 id="home-title">여행 계획,<br />한눈에 설계하고<br />한 장으로 공유하세요.</h1>
          <p className="home-lead">지도에서 일정을 채우면 동선 한 장이 자동으로 만들어져요. 지출·예약부터 여행기까지 한곳에서요.</p>
          <QuickStart />
          <div className="home-hero-actions">
            <a href="/app?new=1" className="home-btn-primary">내 여행 설계 시작하기</a>
            <a href="/sample" className="home-text-link">샘플 먼저 보기</a>
          </div>
          <p className="home-hero-note">공개 여행은 로그인 없이 볼 수 있어요</p>
        </div>
        <figure className="home-hero-visual">
          <InfographicSvg model={ogModel} idPrefix="landing" ariaLabel="멜버른 7박 8일 동선 한 장 미리보기" />
          <figcaption>
            <span>계획에서 자동 생성된 동선 한 장</span>
            <a href="/sample">샘플 미리보기</a>
          </figcaption>
        </figure>
      </section>
      <div className="home-feature-list">
        {BENTO.map((f) => (
          <article key={f.title} className="home-feature-row">
            <h2>{f.title}</h2>
            <p>{f.text}</p>
            <a href={f.href} className="home-text-link">{f.cta}</a>
          </article>
        ))}
      </div>
      <section id="import" className="home-section home-import" aria-labelledby="import-title">
        <details id="import-details" className="home-import-details">
          <summary className="home-import-summary">
            <span>
              <span className="home-import-title" id="import-title">이미 만든 계획 불러오기</span>
              <span className="home-import-desc">플래너 HTML·JSON 파일을 그대로 이어서 편집해요</span>
            </span>
            <span className="home-import-chevron" aria-hidden="true">›</span>
          </summary>
          <div className="mt-4"><Importer /></div>
        </details>
      </section>
    </>
  );

  const discoveryTemplates = affiliateSearchTemplates();
  const stayPanel = <DiscoveryPanel kind="stay" templates={discoveryTemplates} />;
  const tourPanel = <DiscoveryPanel kind="tour" templates={discoveryTemplates} />;

  const myPanel = (
    <>
      <div className="home-panel-head">
        <h2>내 여행</h2>
        <p>로그인하면 내 여행 만들기·편집, 지출·예약 관리, 여행기 작성을 이어갈 수 있어요.</p>
      </div>
      <div className="home-my-actions">
        <a href="/app" className="home-btn-primary">내 여행 열기</a>
        <a href="/#import" className="home-btn-quiet">이미 만든 계획 불러오기</a>
        <a href="/blog" className="home-btn-quiet">여행기 보기</a>
        <p className="home-hero-note">로그인이 필요하면 로그인 화면으로 먼저 이어져요.</p>
      </div>
    </>
  );

  return (
    <div className="home">
      <header className="home-header">
        <div className="home-shell home-header-inner">
          <a href="/" className="home-logo" aria-label="트래블모아 홈">트래블모아</a>
          <a href="/login?next=/app" className="home-nav-login">로그인</a>
          <a href="/app" className="home-cta">내 여행 시작하기</a>
        </div>
      </header>

      <main className="home-shell">
        <HomeTabs panels={{ shared: sharedPanel, plan: planPanel, stay: stayPanel, tour: tourPanel, my: myPanel }} />
      </main>

      <footer className="home-footer">
        <div className="home-shell home-footer-inner">
          <p><strong>트래블모아</strong> · 여행 전용 플랫폼</p>
          <p>계획·공유·지출·예약·여행기 — 사진·예약번호는 공개 페이지에 들어가지 않아요.</p>
          <nav className="flex flex-wrap gap-x-5 gap-y-0 font-bold" aria-label="정책 문서">
            <a href="/privacy" className="inline-flex min-h-11 items-center underline">개인정보처리방침</a>
            <a href="/terms" className="inline-flex min-h-11 items-center underline">이용약관</a>
          </nav>
        </div>
      </footer>
    </div>
  );
}
