import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (f: string) => readFileSync(new URL(f, import.meta.url), "utf8");
const page = read("../app/page.tsx");
const css = read("../app/globals.css");
const discovery = read("../components/DiscoveryPanel.tsx");
const planner = read("../components/PlannerWorkspace.tsx");
const tripMap = read("../components/TripMap.tsx");
const homeTabs = read("../components/HomeTabs.tsx");
const myTrips = read("../components/MyTrips.tsx");

test("화이트 셸 + 클린 LNB 구역 이름, 모바일 알약 유지", () => {
  assert.match(css, /--paper: #ffffff/);
  assert.match(css, /\.home-lnb-section/);
  assert.match(homeTabs, /SECTION_BEFORE/);
  assert.match(css, /@media \(max-width: 959px\)[\s\S]*\.home-lnb \{/);
});

test("계획 불러오기 발견성: 보이는 행 + #import 딥링크 + 내 여행 진입", () => {
  assert.match(page, /home-import-summary/);
  assert.match(page, /이미 만든 계획 불러오기/);
  assert.match(homeTabs, /#import/);
  assert.match(myTrips, /href="\/\#import"/);
  assert.match(css, /\.home-import-summary \{[^}]*min-height: 64px/);
});

test("숙소·투어: 검색 버튼·칩 한 번에 결과로, 빈 상태 한 번만", () => {
  assert.match(discovery, /home-discovery-submit/);
  assert.match(discovery, /goResults\(\)/);
  assert.match(discovery, /home-discovery-empty/);
  assert.doesNotMatch(discovery, /목적지를 입력하면 검색 링크가 열려요/);
  // 일반 탐색에 특정 여행이 새지 않는다
  assert.doesNotMatch(discovery, /멜버른/);
});

test("플래너 첫 진입 한 줄 안내와 빈 상태 행동 초대", () => {
  assert.match(planner, /planner-onboarding/);
  assert.match(planner, /travel-project:onboarded:/);
  assert.match(read("../components/planner/OverviewTab.tsx"), /overview-empty-add/);
  assert.match(myTrips, /새 여행 만들기/);
  assert.match(myTrips, /샘플 복사해서 시작/);
});

test("지도 로딩 인디케이터와 작은 글자·줌 버튼 44px", () => {
  assert.match(tripMap, /지도를 불러오는 중이에요/);
  assert.match(tripMap, /aria-busy=\{ready === 0\}/);
  assert.match(css, /\.leaflet-bar a \{[^}]*width: 44px; height: 44px/);
  assert.match(css, /\.leaflet-control-attribution \{[^}]*font-size: 11px/);
});

test("감사 수정: 로그인·정책 뒤로가기와 중복 CTA 제거", () => {
  assert.match(read("../app/login/page.tsx"), /<BackButton fallback="\/" label="홈" \/>/);
  assert.match(read("../components/LegalPage.tsx"), /<BackButton fallback="\/" label="홈" \/>/);
  assert.doesNotMatch(page, /Google로 로그인/);
});
