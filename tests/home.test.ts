import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const page = readFileSync(new URL("../app/page.tsx", import.meta.url), "utf8");
const tabs = readFileSync(new URL("../components/HomeTabs.tsx", import.meta.url), "utf8");
const css = readFileSync(new URL("../app/globals.css", import.meta.url), "utf8");

test("홈: 공유한 여행을 카드 형식으로 보여준다", () => {
  assert.match(readFileSync(new URL("../components/SharedTripCards.tsx", import.meta.url), "utf8"), /home-trip-card/);
  assert.match(page, /SharedTripCards/);
  assert.match(page, /관리자 공개 여행/);
});

test("홈: 핵심 기능(동선 한 장)과 시작 CTA가 계획 탭에 있다", () => {
  assert.match(page, /동선 한 장/);
  assert.match(page, /내 여행 설계 시작하기/);
});

test("홈 탭: 공유한 여행/여행 계획하기/숙소 알아보기/투어상품 알아보기/내 여행, 키보드 접근", () => {
  for (const label of ["공유한 여행", "여행 계획하기", "숙소 알아보기", "투어상품 알아보기", "내 여행"]) {
    assert.match(tabs, new RegExp(label));
  }
  assert.match(tabs, /role="tablist"/);
  assert.match(tabs, /aria-selected/);
  assert.match(tabs, /ArrowRight/);
  assert.match(page, /<HomeTabs/);
});

test("홈: 광고 슬롯 유지, 숙소·투어 탭은 일반 탐색 패널 (특정 여행 상품 없음)", () => {
  assert.match(page, /<AdSlot slot="home"/);
  assert.match(page, /<DiscoveryPanel kind="stay"/);
  assert.match(page, /<DiscoveryPanel kind="tour"/);
  assert.doesNotMatch(page, /adminStayAffiliateLinks|adminTripAffiliateLinks/);
  assert.doesNotMatch(page, /3ha\.in/);
});

test("홈 CSS: LNB/하단 탭바, 스냅 카드, 터치 타깃", () => {
  assert.match(css, /scroll-snap-type: x mandatory/);
  assert.match(css, /\.home-lnb \{[^}]*position: fixed/s);
  assert.match(css, /min-height: 60px/);
  assert.match(css, /prefers-reduced-motion/);
});

test("UI 폴리시: 홈 CTA 절제와 플래너 모바일 하단 탭", () => {
  assert.doesNotMatch(page, /home-quick-item/);
  assert.doesNotMatch(page, /home-mobile-cta/);
  assert.match(css, /\.planner-bottom-nav \{/);
  assert.match(css, /\.btn-primary \{[^}]*min-height: 44px/s);
});
