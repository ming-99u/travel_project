import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DEMO_HUB_PATH } from "../lib/data/trip";
import { isPublicPath } from "../lib/access";

const read = (rel: string) => readFileSync(new URL(rel, import.meta.url), "utf8");
const css = read("../app/globals.css");
const affiliate = read("../components/AffiliateSlot.tsx");
const dayPage = read("../app/[country]/[city]/[slug]/day/[n]/page.tsx");
const home = read("../app/page.tsx");
const legacy = read("../app/trips/public/[id]/page.tsx");

test("제휴 칩: prose 불릿이 칩 밖에 뜨지 않게 마커를 끈다", () => {
  assert.match(affiliate, /affiliate-chips[^"]*list-none/);
  // .prose-trip ul 보다 낮지 않은 특이성으로 덮어야 실제로 적용된다
  assert.match(css, /\.prose-trip ul\.affiliate-chips,[^}]*list-style: none;/s);
  assert.match(css, /\.prose-trip ul\.affiliate-chips,[^}]*padding-left: 0;/s);
  // 모바일(390px)에서 긴 칩 라벨이 넘치지 않게
  assert.match(affiliate, /min-w-0 max-w-full/);
  assert.match(affiliate, /break-words/);
});

test("일정 타임라인: 숫자 마커 없이 점이 테두리선에 맞는다", () => {
  assert.match(dayPage, /day-timeline[^"]*list-none/);
  assert.match(css, /\.prose-trip ol\.day-timeline \{[^}]*list-style: none;/s);
  assert.match(css, /\.prose-trip ol\.day-timeline \{[^}]*padding-left: 1\.25rem;/s);
  // 점 위치는 pl-5(20px) + 테두리 2px 기준 중심 정렬값 유지
  assert.match(dayPage, /-left-\[27px\]/);
});

test("홈 카드 링크는 관리자 공개 여행의 실제 공개 주소를 가리킨다", () => {
  assert.equal(DEMO_HUB_PATH, "/au/melbourne/melbourne-2027-7n8d");
  assert.match(home, /href=\{DEMO_HUB_PATH\} className="home-btn-primary">여행기 열기/);
  assert.match(home, /href=\{`\$\{DEMO_HUB_PATH\}\/day\/\$\{d\.no\}`\}/);
  assert.doesNotMatch(home, /\/trips\/public\//);
});

test("옛 주소 /trips/public/1 은 무로그인으로 공개 주소로 리다이렉트된다", () => {
  assert.match(legacy, /redirect\(DEMO_HUB_PATH\)/);
  assert.equal(isPublicPath("/trips/public/1"), true);
  assert.equal(isPublicPath(DEMO_HUB_PATH), true);
});
