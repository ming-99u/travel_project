import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { pickResumeTrip, quickStartHref, ddayLabel } from "../lib/resume";

const read = (f: string) => readFileSync(new URL(f, import.meta.url), "utf8");
const entry = (id: string, title: string, start: string, end: string): [string, string] => [
  `travel-project:trip:${id}`,
  JSON.stringify({ trip: { id, title, startDate: start, endDate: end } }),
];

test("이어하기: 다가오는 여행을 먼저, 없으면 가장 최근 여행", () => {
  const entries: Array<[string, string]> = [
    entry("past", "지난 여행", "2026-01-01", "2026-01-05"),
    entry("soon", "멜버른", "2027-02-19", "2027-02-26"),
    entry("later", "이탈리아", "2027-06-01", "2027-06-21"),
    ["other:key", "{}"],
    ["travel-project:trip:broken", "{oops"],
  ];
  assert.equal(pickResumeTrip(entries, "2026-12-31")?.id, "soon");
  assert.equal(pickResumeTrip([entries[0]], "2026-12-31")?.id, "past");
  assert.equal(pickResumeTrip([], "2026-12-31"), null);
});

test("컴포저 빠른 시작: 목적지를 새 여행 폼으로 전달", () => {
  assert.equal(quickStartHref(" 오사카 "), "/app?new=1&dest=%EC%98%A4%EC%82%AC%EC%B9%B4");
  assert.equal(quickStartHref(""), "/app?new=1");
  const my = read("../components/MyTrips.tsx");
  assert.match(my, /params\.get\("dest"\)/);
  assert.match(my, /destination: f\.destination \|\| dest/);
});

test("D-day 라벨: 출발 전·여행 중·지난 여행 숨김", () => {
  assert.equal(ddayLabel(51, 7), "D-51");
  assert.equal(ddayLabel(0, 7), "여행 중");
  assert.equal(ddayLabel(-8, 7), null);
});

test("홈: 컴포저·이어하기·최근 목적지가 연결돼 있다", () => {
  const page = read("../app/page.tsx");
  assert.match(page, /<QuickStart \/>/);
  assert.match(page, /<ResumeTrip \/>/);
  const discovery = read("../components/DiscoveryPanel.tsx");
  assert.match(discovery, /recent-destinations/);
  assert.match(discovery, /최근 본 목적지/);
  const css = read("../app/globals.css");
  assert.match(css, /\.home-composer-input \{[^}]*font-size: 16px/);
  assert.match(css, /\.home-composer-submit \{[^}]*min-height: 44px/);
});
