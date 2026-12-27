import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const page = readFileSync(new URL("../app/page.tsx", import.meta.url), "utf8");
const css = readFileSync(new URL("../app/globals.css", import.meta.url), "utf8");

test("홈: 공유한 여행을 카드 형식으로 보여준다", () => {
  assert.match(page, /id="shared"/);
  assert.match(page, /home-trip-card/);
  assert.match(page, /home-day-card/);
  assert.match(page, /관리자 공개 여행/);
});

test("홈: 핵심 기능(동선 한 장)과 시작 CTA가 히어로에 있다", () => {
  assert.match(page, /동선 한 장/);
  assert.match(page, /내 여행 설계 시작하기/);
  assert.match(page, /home-mobile-cta/);
});

test("홈: 광고 슬롯은 유지하고 제휴 링크는 홈에 직접 붙이지 않는다", () => {
  assert.match(page, /<AdSlot slot="home"/);
  assert.doesNotMatch(page, /AffiliateSlot/);
});

test("홈 CSS: 모바일 스냅 카드와 고정 하단 CTA, 터치 타깃", () => {
  assert.match(css, /scroll-snap-type: x mandatory/);
  assert.match(css, /\.home-mobile-cta \{[^}]*position: fixed/s);
  assert.match(css, /min-height: 52px/);
  assert.match(css, /prefers-reduced-motion/);
});

test("UI 폴리시: 홈 CTA 절제와 플래너 모바일 하단 탭", () => {
  assert.doesNotMatch(page, /home-quick-item/);
  assert.doesNotMatch(page, /home-mobile-cta-sub/);
  assert.match(css, /\.planner-bottom-nav \{/);
  assert.match(css, /\.btn-primary \{[^}]*min-height: 44px/s);
});
