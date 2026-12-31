"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { AffiliateBadge, AffiliateInline } from "@/components/AffiliateSlot";
import ReferenceLinks from "@/components/ReferenceLinks";
import {
  POPULAR_DESTINATIONS,
  STAY_ENTRIES,
  TOUR_ENTRIES,
  discoveryLinks,
  normalizeDestination,
  type DiscoveryTemplate,
} from "@/lib/discovery";

interface Props {
  kind: "stay" | "tour";
  templates: DiscoveryTemplate[];
}

const COPY = {
  stay: {
    title: "숙소 알아보기",
    lead: "어디로 떠나세요? 목적지를 넣으면 숙소 검색을 바로 시작할 수 있어요.",
    placeholder: "목적지 입력 (예: 오사카, Osaka)",
    howto: "목적지를 입력하거나 인기 목적지를 골라보세요. 호텔·민박·리조트처럼 종류별로 검색 페이지가 새 창에서 열리고, 날짜와 인원은 예약 사이트에서 고르면 돼요. 마음에 드는 숙소는 여행 계획의 날짜별 골라놓기에 기록해 둘 수 있어요.",
  },
  tour: {
    title: "투어상품 알아보기",
    lead: "어디로 떠나세요? 목적지를 넣으면 투어·티켓 검색을 바로 시작할 수 있어요.",
    placeholder: "목적지 입력 (예: 오사카, Osaka)",
    howto: "목적지를 입력하거나 인기 목적지를 골라보세요. 투어·입장권·유심·렌터카·항공까지 카테고리별 검색 페이지가 새 창에서 열리고, 날짜와 조건은 예약 사이트에서 고르면 돼요. 마음에 드는 상품은 여행 계획의 날짜별 골라놓기에 기록해 둘 수 있어요.",
  },
} as const;

/**
 * 숙소·투어 일반 탐색 패널.
 * 특정 여행의 숙소·상품을 보여주지 않고, 목적지 기준 제휴 검색 진입만 제공한다.
 * 링크가 없는 도시·카테고리는 일반 예약 링크로 대체하지 않고 "준비 중"으로 표시한다.
 * 목적지 입력은 영문·별칭·행정구역 접미사를 정규화한다 (Osaka→오사카, 오사카시→오사카).
 */
export default function DiscoveryPanel({ kind, templates }: Props) {
  const copy = COPY[kind];
  const entries = kind === "stay" ? STAY_ENTRIES : TOUR_ENTRIES;
  const [city, setCity] = useState("");
  const [recent, setRecent] = useState<string[]>([]);
  // 최근 목적지 기억 — 다시 왔을 때 한 번에 복귀 (이어하기 패턴)
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem("travel-project:recent-destinations");
      if (raw) setRecent((JSON.parse(raw) as string[]).slice(0, 4));
    } catch {
      setRecent([]);
    }
  }, []);
  const remember = (dest: string) => {
    setRecent((prev) => {
      const next = [dest, ...prev.filter((d) => d !== dest)].slice(0, 4);
      try {
        window.localStorage.setItem("travel-project:recent-destinations", JSON.stringify(next));
      } catch {
        // 저장 실패해도 탐색은 계속
      }
      return next;
    });
  };
  const results = useMemo(() => discoveryLinks(city, entries, templates), [city, entries, templates]);
  const readyLinks = results.flatMap((r) => (r.link ? [r.link] : []));
  const place = normalizeDestination(city);
  const resultsRef = useRef<HTMLDivElement>(null);
  const goResults = () => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.setTimeout(() => resultsRef.current?.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" }), 30);
  };

  return (
    <>
      <div className="home-panel-head">
        <h2>{copy.title}</h2>
        <p>{copy.lead}</p>
      </div>

      <form
        className="home-discovery-search"
        onSubmit={(e) => {
          e.preventDefault();
          if (place) {
            remember(place);
            goResults();
          }
        }}
      >
        <label className="sr-only" htmlFor={`discovery-city-${kind}`}>목적지</label>
        <div className="home-discovery-row">
        <input
          id={`discovery-city-${kind}`}
          type="search"
          value={city}
          onChange={(e) => setCity(e.target.value)}
          placeholder={copy.placeholder}
          autoComplete="off"
          className="home-discovery-input"
          enterKeyHint="search"
        />
        <button type="submit" className="home-discovery-submit" disabled={!place}>
          {kind === "stay" ? "숙소 검색" : "투어 검색"}
        </button>
        </div>
        {recent.length > 0 ? (
          <div className="home-discovery-chips" aria-label="최근 본 목적지">
            <span className="home-discovery-recent-label">최근</span>
            {recent.map((dest) => (
              <button
                key={`recent-${dest}`}
                type="button"
                className="home-discovery-chip"
                aria-pressed={place === dest}
                onClick={() => {
                  setCity(dest);
                  remember(dest);
                  goResults();
                }}
              >
                {dest}
              </button>
            ))}
          </div>
        ) : null}
        <div className="home-discovery-chips" aria-label="인기 목적지">
          {POPULAR_DESTINATIONS.map((dest) => (
            <button
              key={dest}
              type="button"
              className="home-discovery-chip"
              aria-pressed={place === dest}
              onClick={() => {
                setCity(dest);
                remember(dest);
                goResults();
              }}
            >
              {dest}
            </button>
          ))}
        </div>
      </form>

      {!place ? (
        <p className="home-discovery-empty" role="status">
          목적지를 입력하거나 위 인기 목적지를 골라주세요. 고르면 바로 아래에 검색 링크가 열려요.
        </p>
      ) : null}
      <div ref={resultsRef} className="home-discovery-results">
      <AffiliateBadge show={readyLinks.length > 0} />
      <div className="home-stay-grid">
        {results.map(({ entry, link, note }) => (
          <article key={entry.key} className="home-stay-card">
            <h3>{place ? `${place} ${entry.title}` : entry.title}</h3>
            <p className="home-stay-note">{entry.note}</p>
            {link ? (
              <>
                <AffiliateInline links={[link]} label={`${place} ${entry.title} 검색하기`} showDisclosure={false} />
                {note ? <p className="home-stay-note">{note}</p> : null}
              </>
            ) : place ? (
              <p className="home-discovery-soon">{place} {entry.title} 제휴 검색은 준비 중이에요.</p>
            ) : null}
          </article>
        ))}
      </div>

      {place && readyLinks.length === 0 ? (
        <p className="home-trip-note">
          {place} 제휴 검색 링크는 아직 준비 중이에요. 일반 예약 링크로 대신 연결하지 않아요.
          아래 참고자료로 먼저 후기를 살펴보세요.
        </p>
      ) : null}

      {place ? (
        <section className="home-discovery-reference" aria-label="여행 참고자료">
          <p className="home-discovery-reference-title">참고자료 (제휴 링크 아님)</p>
          <ReferenceLinks place={place} showTitle={false} />
        </section>
      ) : null}

      </div>
      <p className="home-stay-note">{copy.howto}</p>
      <p className="home-trip-note">가격·재고는 예약 사이트에서 확인하세요. 여기에는 가짜 가격을 표시하지 않아요.</p>
    </>
  );
}
