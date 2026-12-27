import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (rel: string) => readFileSync(new URL(rel, import.meta.url), "utf8");
const css = read("../app/globals.css");
const tabs = read("../components/HomeTabs.tsx");
const affiliate = read("../components/AffiliateSlot.tsx");
const page = read("../app/page.tsx");

test("모바일: 가로 넘침 가드와 유동 그리드 (360/390/412/430/540)", () => {
  assert.match(css, /html \{[^}]*overflow-x: clip;/s);
  assert.match(css, /body \{[^}]*overflow-x: clip;/s);
  assert.match(css, /@media \(max-width: 959px\) \{\s*\.home-layout \{ grid-template-columns: minmax\(0, 1fr\); \}\s*\}/);
  assert.doesNotMatch(css, /\n\.home-layout \{ grid-template-columns: minmax\(0, 1fr\); \}/, "1열 규칙이 무조건 덮으면 데스크톱 2열 LNB가 깨진다");
  assert.match(css, /\.home-panels, \.home-panel,/);
  assert.match(css, /\.home-shell \{ padding-inline: 1rem; \}/);
});

test("모바일: 여행 카드 정보 그리드 2열, 기간이 화면을 밀지 않는다", () => {
  assert.match(css, /\.home-trip-meta \{ grid-template-columns: repeat\(2, minmax\(0, 1fr\)\);/);
  assert.match(css, /\.home-trip-meta > div:first-child \{ grid-column: span 2; \}/);
  assert.match(css, /@media \(min-width: 640px\) \{[\s\S]*?\.home-trip-meta \{ grid-template-columns: minmax\(0, 1\.9fr\)/);
  assert.match(css, /\.home-trip-actions \.home-btn-primary,[^}]*flex: 1 1 0;/s);
});

test("모바일: 날짜별 카드 스냅 스크롤에 다음 카드 peek와 힌트", () => {
  assert.match(page, /home-day-hint/);
  assert.match(page, /옆으로 밀어 보기/);
  assert.match(css, /\.home-day-card \{ flex-basis: 78%;/);
  assert.match(css, /scroll-padding-inline: 1rem;/);
  assert.match(css, /@media \(min-width: 960px\) \{[\s\S]*?\.home-day-hint \{ display: none; \}/);
});

test("모바일: 헤더·하단 탭바 불투명 배경 (스크롤 시 본문 비침 없음)", () => {
  assert.match(css, /\.home-header \{[^}]*background: var\(--home-bg\);/s);
  assert.doesNotMatch(css, /color-mix\(in srgb, var\(--home-bg\) \d+%, transparent\)/);
  assert.doesNotMatch(css, /color-mix\(in srgb, var\(--home-surface\) \d+%, transparent\)/);
});

test("모바일: 하단 탭 짧은 라벨 한 줄, 데스크톱은 전체 라벨", () => {
  for (const short of ["공유 여행", "계획하기", "숙소 찾기", "투어상품"]) {
    assert.match(tabs, new RegExp(`shortLabel: "${short}"`));
  }
  assert.match(tabs, /aria-label=\{tab\.label\}/);
  assert.match(css, /\.home-tab \{ font-size: 0\.8125rem;/);
  assert.match(css, /\.home-tab-label \{ white-space: nowrap; \}/);
  assert.match(css, /\.home-tab-label-full \{ display: block; \}/);
});

test("숙소·투어: 제휴 버튼 균일 그리드, 고지는 작지만 읽히는 크기·대비", () => {
  assert.match(affiliate, /affiliate-chip-grid[^"]*grid-cols-2/);
  assert.match(affiliate, /min-h-12 w-full/);
  assert.match(affiliate, /affiliate-disclosure[^"]*text-xs/);
  assert.doesNotMatch(affiliate, /text-\[11px\] leading-snug/);
  assert.match(css, /--muted: #59554c;/);
  assert.match(css, /\.home-stay-card \{ padding: 1\.25rem; \}/);
});
