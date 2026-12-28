import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { filterSharedFeed, type SharedFeedItem } from "../lib/shared-feed";

const read = (f: string) => readFileSync(new URL(f, import.meta.url), "utf8");
const css = read("../app/globals.css");
const feed = read("../components/SharedTripCards.tsx");

const item = (p: Partial<SharedFeedItem>): SharedFeedItem => ({
  id: "x", kind: "public", title: "여행", sub: "", href: "/", cta: "열기",
  tags: [], keywords: [], nights: null, days: null, routeCities: [], ...p,
});
const items = [
  item({ id: "mel", title: "멜버른 7박 8일", keywords: ["호주"], nights: 7, days: 8, routeCities: ["멜버른"] }),
  item({ id: "sample", kind: "sample", title: "샘플 여행 미리보기", keywords: ["멜버른", "복사"], nights: 7, days: 8 }),
  item({ id: "create", kind: "create", title: "내 여행도 카드로 공유하기", keywords: ["만들기"] }),
  item({ id: "short", title: "오사카 2박 3일", keywords: ["일본"], nights: 2, days: 3, routeCities: ["오사카"] }),
];

test("공유 피드 검색·필터: 도시·종류로 좁히고 없으면 빈 결과", () => {
  assert.deepEqual(filterSharedFeed(items, { query: "멜버른" }).map((i) => i.id), ["mel", "sample"]);
  assert.deepEqual(filterSharedFeed(items, { query: "멜버른 복사" }).map((i) => i.id), ["sample"]);
  assert.deepEqual(filterSharedFeed(items, { filter: "create" }).map((i) => i.id), ["create"]);
  assert.deepEqual(filterSharedFeed(items, { query: "없는도시" }), []);
});

test("공유 피드 정렬: 짧은/긴 여행순, 기간 없는 카드는 항상 뒤", () => {
  assert.deepEqual(filterSharedFeed(items, { sort: "short" }).map((i) => i.id), ["short", "mel", "sample", "create"]);
  assert.deepEqual(filterSharedFeed(items, { sort: "long" }).map((i) => i.id), ["mel", "sample", "short", "create"]);
  assert.deepEqual(filterSharedFeed(items, {}).map((i) => i.id), ["mel", "sample", "create", "short"]);
});

test("피드 UI: 검색·정렬·필터 44px, 빈 상태 초기화, 동선 썸네일 다양화", () => {
  assert.match(feed, /shared-feed-search/);
  assert.match(feed, /검색·필터 초기화/);
  assert.match(feed, /RouteThumb/);
  assert.match(feed, /strokeDasharray/);
  assert.match(css, /\.shared-filter \{[^}]*min-height: 44px/);
  assert.match(css, /\.shared-search \{[^}]*font-size: 16px/);
  assert.match(css, /\.shared-thumb/);
});

test("모션: 탭 전환은 짧게, reduced-motion이면 전역으로 끄고 스크롤도 즉시", () => {
  assert.match(css, /home-panel-in 0\.18s/);
  assert.match(css, /@media \(prefers-reduced-motion: reduce\) \{[^}]*\*::before/);
  assert.match(feed, /prefers-reduced-motion: reduce/);
  assert.match(read("../components/DiscoveryPanel.tsx"), /prefers-reduced-motion: reduce/);
});

test("작은 터치 영역 정리: 칩·지도 토글·공개 토글·상태 버튼 44px", () => {
  assert.match(css, /\.chip \{ min-height: 44px; \}/);
  assert.match(read("../components/planner/MapTab.tsx"), /min-h-11 items-center rounded-full/);
  assert.match(read("../components/planner/ChecksTab.tsx"), /min-h-11 shrink-0 items-center rounded-full/);
  assert.match(read("../components/planner/BookingsTab.tsx"), /min-h-11 shrink-0 items-center rounded-full/);
  assert.match(read("../app/login/page.tsx"), /min-h-11 items-center font-bold underline/);
});
