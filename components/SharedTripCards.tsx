"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  SHARED_FEED_FILTERS,
  filterSharedFeed,
  type SharedFeedFilter,
  type SharedFeedItem,
  type SharedFeedSort,
} from "@/lib/shared-feed";

/** 카드 썸네일 다양화 — 커버 사진이 없으면 동선선 썸네일(샘플=정차점, 시작하기=점선+빈 정차점) */
function RouteThumb({ item }: { item: SharedFeedItem }) {
  const stops = item.routeCities.length > 0 ? item.routeCities.slice(0, 4) : ["출발", "도시", "도착"];
  const dashed = item.kind === "create";
  return (
    <div className="home-trip-visual shared-thumb" aria-hidden="true">
      <svg viewBox="0 0 320 150" role="presentation" focusable="false">
        <path
          d="M28 108 C 96 108, 104 44, 160 44 S 244 96, 292 62"
          fill="none"
          stroke="var(--route, #1648c9)"
          strokeWidth="3"
          strokeLinecap="round"
          strokeDasharray={dashed ? "2 9" : undefined}
        />
        {stops.map((city, i) => {
          const pts = [
            [28, 108],
            [160, 44],
            [228, 84],
            [292, 62],
          ] as const;
          const [x, y] = pts[Math.min(i, pts.length - 1)];
          return (
            <g key={`${city}-${i}`}>
              <circle cx={x} cy={y} r="10" fill="#fff" stroke="var(--route, #1648c9)" strokeWidth="3" />
              <text x={x} y={y + 4} textAnchor="middle" fontSize="11" fontWeight="800" fill="var(--route-ink, #0f379c)">
                {dashed ? "+" : i + 1}
              </text>
              <text x={x} y={y + 30} textAnchor="middle" fontSize="12" fontWeight="700" fill="#3c4450">
                {city}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

function FeedCard({ item }: { item: SharedFeedItem }) {
  return (
    <article className="home-trip-card shared-card">
      {item.cover ? (
        <div className="home-trip-visual home-trip-visual-cover">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={item.cover.src} alt={item.cover.alt} width={1200} height={800} loading="lazy" />
        </div>
      ) : (
        <RouteThumb item={item} />
      )}
      <div className="home-trip-body">
        <div className="home-trip-tags">
          {item.tags.map((tag, i) => (
            <span key={tag} className={i === 0 && item.kind === "public" ? "home-tag home-tag-accent" : "home-tag"}>
              {tag}
            </span>
          ))}
          {item.nights !== null && item.days !== null ? (
            <span className="home-tag">
              {item.nights}박 {item.days}일
            </span>
          ) : null}
          {item.dday ? <span className="home-tag home-tag-dday">{item.dday}</span> : null}
        </div>
        <h2>{item.title}</h2>
        <p className="home-trip-sub">{item.sub}</p>
        {item.routeCities.length > 0 ? (
          <p className="home-trip-route" aria-label="동선">
            {item.routeCities.map((c, i) => (
              <span key={`${c}-${i}`}>
                {i > 0 && (
                  <span className="home-route-arrow" aria-hidden="true">
                    →
                  </span>
                )}
                <span className="home-route-city">{c}</span>
              </span>
            ))}
          </p>
        ) : null}
        {item.period ? (
          <dl className="home-trip-meta">
            <div>
              <dt>기간</dt>
              <dd className="home-trip-period">{item.period}</dd>
            </div>
            <div>
              <dt>숙소</dt>
              <dd>{item.stays ?? 0}곳</dd>
            </div>
            <div>
              <dt>일정</dt>
              <dd>{item.days}일 기록</dd>
            </div>
          </dl>
        ) : null}
        <div className="home-trip-actions">
          <a href={item.href} className="home-btn-primary">
            {item.cta}
          </a>
        </div>
      </div>
    </article>
  );
}

/**
 * 공유한 여행 피드 — 검색·종류 필터·기간 정렬.
 * 모바일은 옆으로 넘기는 스냅 캐러셀(다음 카드 살짝 보임+점 표시), PC는 카드 피드 그리드.
 */
export default function SharedTripCards({ items }: { items: SharedFeedItem[] }) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<SharedFeedFilter>("all");
  const [sort, setSort] = useState<SharedFeedSort>("recommended");
  const visible = useMemo(() => filterSharedFeed(items, { query, filter, sort }), [items, query, filter, sort]);

  useEffect(() => {
    setIndex(0);
    trackRef.current?.scrollTo({ left: 0, behavior: "auto" });
  }, [query, filter, sort]);

  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;
    const onScroll = () => {
      const card = track.querySelector<HTMLElement>(".shared-card");
      if (!card) return;
      const step = card.offsetWidth + 12;
      setIndex(Math.max(0, Math.min(visible.length - 1, Math.round(track.scrollLeft / step))));
    };
    track.addEventListener("scroll", onScroll, { passive: true });
    return () => track.removeEventListener("scroll", onScroll);
  }, [visible.length]);

  const go = (i: number) => {
    const track = trackRef.current;
    const card = track?.querySelector<HTMLElement>(".shared-card");
    if (!track || !card) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    track.scrollTo({ left: i * (card.offsetWidth + 12), behavior: reduced ? "auto" : "smooth" });
  };

  const reset = () => {
    setQuery("");
    setFilter("all");
    setSort("recommended");
  };

  return (
    <div className="shared-cards">
      <div className="shared-toolbar">
        <label className="sr-only" htmlFor="shared-feed-search">
          공유한 여행 검색
        </label>
        <input
          id="shared-feed-search"
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="도시·여행 이름 찾기"
          autoComplete="off"
          enterKeyHint="search"
          className="shared-search"
        />
        <label className="sr-only" htmlFor="shared-feed-sort">
          정렬
        </label>
        <select
          id="shared-feed-sort"
          value={sort}
          onChange={(e) => setSort(e.target.value as SharedFeedSort)}
          className="shared-sort"
        >
          <option value="recommended">추천순</option>
          <option value="short">짧은 여행순</option>
          <option value="long">긴 여행순</option>
        </select>
      </div>
      <div className="shared-filters" role="group" aria-label="여행 종류">
        {SHARED_FEED_FILTERS.map((f) => (
          <button
            key={f.id}
            type="button"
            aria-pressed={filter === f.id}
            className={filter === f.id ? "shared-filter is-on" : "shared-filter"}
            onClick={() => setFilter(f.id)}
          >
            {f.label}
          </button>
        ))}
        <span className="shared-count" role="status" aria-live="polite">
          {visible.length}개
        </span>
      </div>

      {visible.length === 0 ? (
        <div className="shared-empty">
          <p>
            <strong>찾는 여행이 없어요.</strong>
            <br />
            검색어를 줄이거나 종류를 전체로 바꿔 보세요.
          </p>
          <button type="button" className="home-btn-quiet" onClick={reset}>
            검색·필터 초기화
          </button>
        </div>
      ) : (
        <>
          <div ref={trackRef} className="shared-track" role="region" aria-label="공유한 여행 카드, 옆으로 넘겨 보기">
            {visible.map((item) => (
              <FeedCard key={item.id} item={item} />
            ))}
          </div>
          {visible.length > 1 ? (
            <div className="shared-dots" aria-label="카드 위치">
              {visible.map((item, i) => (
                <button
                  key={item.id}
                  type="button"
                  aria-label={`${i + 1}번째 카드로 이동`}
                  aria-current={index === i}
                  className={index === i ? "is-on" : ""}
                  onClick={() => go(i)}
                />
              ))}
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}
