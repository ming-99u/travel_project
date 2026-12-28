import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const page = readFileSync(new URL("../app/page.tsx", import.meta.url), "utf8");
const css = readFileSync(new URL("../app/globals.css", import.meta.url), "utf8");

test("홈 공유 여행: 카드 캐러셀, 날짜 슬라이드 제거", () => {
  assert.match(page, /SharedTripCards count=\{3\}/);
  assert.doesNotMatch(page, /home-day-row/);
  assert.doesNotMatch(page, /날짜별 카드 · 옆으로 밀어 보기/);
  assert.match(css, /scroll-snap-type: x mandatory/);
  assert.match(css, /\.shared-card \{ flex: 0 0 86%/);
  assert.match(css, /@media \(min-width: 960px\)[\s\S]*\.shared-track \{[^}]*display: grid/);
});

test("뒤로가기 버튼: 허브·일자·샘플·플래너", () => {
  for (const f of [
    "../app/[country]/[city]/[slug]/page.tsx",
    "../app/[country]/[city]/[slug]/day/[n]/page.tsx",
    "../app/sample/page.tsx",
  ]) {
    assert.match(readFileSync(new URL(f, import.meta.url), "utf8"), /<BackButton /);
  }
  assert.match(css, /\.back-btn \{[^}]*min-height: 44px/);
});
