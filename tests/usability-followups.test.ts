import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { canAccessPath, GUEST, isPublicPath, requiresLogin } from "../lib/access";

const read = (rel: string) => readFileSync(new URL(`../${rel}`, import.meta.url), "utf8");

test("감사 후속 #1: 샘플 미리보기는 게스트 공개, 편집 경로는 로그인 필요", () => {
  assert.equal(isPublicPath("/sample"), true);
  assert.equal(canAccessPath(GUEST, "/sample"), true);
  assert.equal(requiresLogin("/app/trips/melbourne-2027"), true);
  const sample = read("app/sample/page.tsx");
  assert.match(sample, /읽기 전용 미리보기/);
  assert.match(sample, /loginUrlFor\(DEMO_APP_PATH\)/);
});

test("감사 후속 #2: 공개 허브에 복제 CTA가 있다", () => {
  const hub = read("app/[country]/[city]/[slug]/page.tsx");
  assert.match(hub, /이 동선으로 내 여행 시작/);
  assert.match(hub, /loginUrlFor\(DEMO_APP_PATH\)/);
});

test("감사 후속 #3: 홈 카드에서 동선 이미지 중복을 줄이고 대표 커버로 채운다", () => {
  const home = read("app/page.tsx");
  assert.equal((home.match(/<InfographicSvg/g) ?? []).length, 1);
  const feed = read("components/SharedTripCards.tsx");
  assert.match(feed, /home-trip-visual-cover/);
  assert.match(home, /src: "\/home-trip-cover\.png"/);
  assert.doesNotMatch(home, /home-trip-visual-compact/);
  assert.match(home, /href: "\/sample"/);
});

test("감사 후속 #4: 주요 삭제에 확인이 있다", () => {
  for (const rel of [
    "components/planner/BudgetTab.tsx",
    "components/planner/PrepTab.tsx",
    "components/planner/DaysTab.tsx",
    "components/planner/StaysTab.tsx",
    "components/planner/BookingsTab.tsx",
    "components/planner/ChecksTab.tsx",
    "components/planner/OverviewTab.tsx",
  ]) {
    assert.match(read(rel), /window\.confirm\([^)]*삭제/, rel);
  }
});

test("감사 후속 #5: 용어 통일·준비 칩·목록 우선·스켈레톤", () => {
  const hub = read("app/[country]/[city]/[slug]/page.tsx");
  assert.doesNotMatch(hub, /#0|시리즈 \d|v\{hub\.version\}/);
  assert.match(read("components/planner/PrepTab.tsx"), /준비 섹션 이동/);
  const myTrips = read("components/MyTrips.tsx");
  assert.ok(myTrips.indexOf("내 여행 목록") < myTrips.indexOf("새 여행 만들기"), "목록이 만들기 폼보다 먼저");
  assert.match(myTrips, /skeleton/);
  assert.match(read("components/PlannerWorkspace.tsx"), /일정·지도/);
});
