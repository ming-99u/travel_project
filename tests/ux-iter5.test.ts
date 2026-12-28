import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (f: string) => readFileSync(new URL(f, import.meta.url), "utf8");

test("FOUC: 인라인 크리티컬 CSS가 셸 뼈대를 먼저 그린다", () => {
  const layout = read("../app/layout.tsx");
  assert.match(layout, /CRITICAL_CSS/);
  assert.match(layout, /dangerouslySetInnerHTML/);
  // 스타일 없는 링크 나열 방지 + 헤더/카드/탭바 뼈대
  assert.match(layout, /a\{color:inherit;text-decoration:none\}/);
  assert.match(layout, /\.home-header\{position:sticky/);
  assert.match(layout, /\.home-trip-card\{[^}]*border-radius:14px/);
  assert.match(layout, /\.home-lnb\{position:fixed/);
});

test("뒤로가기 복원: 고정 헤더 아래에 멈추는 스크롤 패딩·마진", () => {
  const css = read("../app/globals.css");
  assert.match(css, /html \{ scroll-padding-top: 4\.75rem; \}/);
  assert.match(css, /\.home-trip-card, \.shared-card[^{]*\{ scroll-margin-top: 4\.75rem; \}/);
});

test("플로팅 탭바: 모바일 하단 여백으로 카드 아랫부분 확보", () => {
  const css = read("../app/globals.css");
  assert.match(css, /@media \(max-width: 959px\) \{\s*\.home-layout \{ padding-bottom: calc\(6\.5rem \+ env\(safe-area-inset-bottom\)\); \}/);
  assert.match(css, /\.shared-track \{ padding-bottom: 1\.25rem; \}/);
});

test("검색 placeholder: 정렬 상자에 잘리지 않게 짧게", () => {
  const cards = read("../components/SharedTripCards.tsx");
  assert.match(cards, /placeholder="도시·여행 이름 찾기"/);
  assert.doesNotMatch(cards, /도시·여행 이름으로 찾기 \(예: 멜버른\)/);
});
