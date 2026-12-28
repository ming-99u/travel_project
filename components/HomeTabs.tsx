"use client";

import { Fragment, useCallback, useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";

export const HOME_TABS = [
  { id: "shared", label: "공유한 여행", shortLabel: "공유한 여행", hint: "공개 여행 둘러보기" },
  { id: "plan", label: "여행 계획하기", shortLabel: "계획하기", hint: "동선 한 장 만들기" },
  { id: "stay", label: "숙소 알아보기", shortLabel: "숙소", hint: "숙소 비교·검색" },
  { id: "tour", label: "투어상품 알아보기", shortLabel: "투어상품", hint: "투어·티켓 검색" },
  { id: "my", label: "내 여행", shortLabel: "내 여행", hint: "로그인하고 이어가기" },
] as const;

export type HomeTabId = (typeof HOME_TABS)[number]["id"];

function TabIcon({ id }: { id: HomeTabId }) {
  const common = {
    width: 20,
    height: 20,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.8,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true,
  };
  if (id === "shared")
    return (
      <svg {...common}><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c2.5 2.6 3.8 5.7 3.8 9S14.5 18.4 12 21c-2.5-2.6-3.8-5.7-3.8-9S9.5 5.6 12 3Z" /></svg>
    );
  if (id === "plan")
    return (
      <svg {...common}><path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2Z" /><path d="M9 4v14M15 6v14" /></svg>
    );
  if (id === "tour")
    return (
      <svg {...common}><path d="M4 8a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v2a2 2 0 1 0 0 4v2a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-2a2 2 0 1 0 0-4V8Z" /><path d="M13 6v2M13 11v2M13 16v2" /></svg>
    );
  if (id === "stay")
    return (
      <svg {...common}><path d="M3 18v-6a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v6" /><path d="M3 18h18M5 10V6h14v4" /></svg>
    );
  return (
    <svg {...common}><rect x="4" y="7" width="16" height="13" rx="2" /><path d="M9 7V5a3 3 0 0 1 6 0v2" /></svg>
  );
}

function tabFromHash(): HomeTabId {
  if (typeof window === "undefined") return "shared";
  const id = window.location.hash.replace("#", "");
  if (id === "import") return "plan";
  return HOME_TABS.some((t) => t.id === id) ? (id as HomeTabId) : "shared";
}

/** PC LNB 구역 이름 — 모바일 하단 알약에서는 숨긴다 */
const SECTION_BEFORE: Partial<Record<HomeTabId, string>> = {
  shared: "시작",
  stay: "알아보기",
  my: "내 공간",
};

/**
 * 홈 탭 셸 — 최신 AI 앱 패턴:
 * 데스크톱은 슬림 LNB(아이콘+라벨), 모바일은 하단 탭바.
 * 한 번에 한 탭만 보여 긴 스크롤을 없앤다.
 */
export default function HomeTabs({ panels }: { panels: Record<HomeTabId, ReactNode> }) {
  const [active, setActive] = useState<HomeTabId>("shared");
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  useEffect(() => {
    setActive(tabFromHash());
    if (window.location.hash === "#import") {
      window.setTimeout(() => {
        const details = document.getElementById("import-details") as HTMLDetailsElement | null;
        if (details) details.open = true;
        document.getElementById("import")?.scrollIntoView({ block: "start" });
      }, 60);
    }
    const onHash = () => {
      setActive(tabFromHash());
      if (window.location.hash === "#import") {
        window.setTimeout(() => {
          const details = document.getElementById("import-details") as HTMLDetailsElement | null;
          if (details) details.open = true;
          document.getElementById("import")?.scrollIntoView({ block: "start" });
        }, 60);
      }
    };
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  const select = useCallback((id: HomeTabId, focus = false) => {
    setActive(id);
    window.history.replaceState(null, "", `#${id}`);
    if (focus) {
      const idx = HOME_TABS.findIndex((t) => t.id === id);
      tabRefs.current[idx]?.focus();
    }
    window.scrollTo({ top: 0, behavior: "auto" });
  }, []);

  const onKeyDown = (e: KeyboardEvent, index: number) => {
    const last = HOME_TABS.length - 1;
    let next: number | null = null;
    if (e.key === "ArrowRight" || e.key === "ArrowDown") next = index === last ? 0 : index + 1;
    else if (e.key === "ArrowLeft" || e.key === "ArrowUp") next = index === 0 ? last : index - 1;
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = last;
    if (next === null) return;
    e.preventDefault();
    select(HOME_TABS[next].id, true);
  };

  return (
    <div className="home-layout">
      <nav className="home-lnb" aria-label="홈 메뉴">
        <div role="tablist" aria-label="홈 탭" className="home-tablist">
          {HOME_TABS.map((tab, i) => (
            <Fragment key={tab.id}>
            {SECTION_BEFORE[tab.id] ? (
              <span key={`section-${tab.id}`} className="home-lnb-section" aria-hidden="true">{SECTION_BEFORE[tab.id]}</span>
            ) : null}
            <button
              key={tab.id}
              ref={(el) => {
                tabRefs.current[i] = el;
              }}
              type="button"
              role="tab"
              id={`home-tab-${tab.id}`}
              aria-selected={active === tab.id}
              aria-controls={`home-panel-${tab.id}`}
              aria-label={tab.label}
              tabIndex={active === tab.id ? 0 : -1}
              className="home-tab"
              onClick={() => select(tab.id)}
              onKeyDown={(e) => onKeyDown(e, i)}
            >
              <TabIcon id={tab.id} />
              <span className="home-tab-text">
                <span className="home-tab-label home-tab-label-full">{tab.label}</span>
                <span className="home-tab-label home-tab-label-short" aria-hidden="true">{tab.shortLabel}</span>
                <span className="home-tab-hint">{tab.hint}</span>
              </span>
              <span className="home-tab-dot" aria-hidden="true" />
            </button>
            </Fragment>
          ))}
        </div>
        <a href="/app?new=1" className="home-lnb-cta">새 여행 만들기</a>
      </nav>

      <div className="home-panels">
        {HOME_TABS.map((tab) => (
          <section
            key={tab.id}
            role="tabpanel"
            id={`home-panel-${tab.id}`}
            aria-labelledby={`home-tab-${tab.id}`}
            hidden={active !== tab.id}
            className="home-panel"
          >
            {panels[tab.id]}
          </section>
        ))}
      </div>
    </div>
  );
}
