import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (f: string) => readFileSync(new URL(f, import.meta.url), "utf8");

test("로그인 복귀: 탭 쿼리 보존, 실패해도 next 유지, 모르는 오류도 안내", () => {
  assert.match(read("../components/AuthGate.tsx"), /window\.location\.search \+ window\.location\.hash/);
  const cb = read("../app/api/auth/google/callback/route.ts");
  assert.match(cb, /error=\$\{error\}&next=\$\{encodeURIComponent\(next\)\}/);
  assert.match(read("../app/login/page.tsx"), /ERROR_TEXT\[params\.error\] \?\?/);
  assert.match(read("../app/login/page.tsx"), /원래 보려던 화면으로 바로 돌아가요/);
});

test("플래너 흐름: Enter로 첫 장소 추가, 추가 후 포커스·일정 보기, 일차 라벨 통일", () => {
  const ov = read("../components/planner/OverviewTab.tsx");
  assert.match(ov, /e\.key === "Enter" && dropdownOpen && results\.length > 0/);
  assert.match(ov, /aria-expanded=\{dropdownOpen/);
  assert.match(ov, /일정 보기/);
  assert.match(ov, /overview-item-name/);
  assert.doesNotMatch(ov, />D\{d\.no\}</);
  assert.doesNotMatch(ov, /블로그 글/);
  assert.match(ov, /tabIndex=\{active \? 0 : -1\}/);
});

test("비용·예약: 보이는 라벨, 오류 포커스, 우선순위 단어 선택, 빈 상태 초대", () => {
  const budget = read("../components/planner/BudgetTab.tsx");
  assert.match(budget, /<span className="label">지출 이름<\/span>/);
  assert.match(budget, /expense-form-error/);
  assert.match(budget, /nameRef\.current\?\.focus\(\)/);
  const bookings = read("../components/planner/BookingsTab.tsx");
  assert.match(bookings, /우선순위 높음/);
  assert.doesNotMatch(bookings, /우선순위 \(1 높음/);
  assert.match(bookings, /아직 예약이 없어요/);
  assert.match(bookings, /aria-pressed=\{filter === k\}/);
  assert.match(read("../components/planner/StaysTab.tsx"), /아직 숙소가 없어요/);
  assert.match(read("../components/planner/ChecksTab.tsx"), /아직 체크리스트가 없어요/);
});

test("내 여행: 불러오기 실패와 빈 상태 분리, 만들기 딥링크, 제목 순서", () => {
  const my = read("../components/MyTrips.tsx");
  assert.match(my, /loadFailed \? \(/);
  assert.match(my, /여행이 사라진 게 아니에요/);
  assert.match(my, /get\("new"\) === "1"/);
  assert.match(read("../components/HomeTabs.tsx"), /href="\/app\?new=1"/);
  assert.ok(my.indexOf("<h1") < my.indexOf("내 여행 설계하기"));
});

test("일자 페이지: 중복 길잡이 제거, 본문 가독성, 목차 접힘", () => {
  const day = read("../app/[country]/[city]/[slug]/day/[n]/page.tsx");
  assert.doesNotMatch(day, /aria-label="breadcrumb"/);
  assert.match(day, /이전 · \{day\.prev\.no\}일차/);
  assert.match(day, /이 날은 아직 등록된 일정이 없어요/);
  assert.doesNotMatch(day, /<details className="card mt-6 p-4" open>/);
});

test("포커스·모션: 공유 모달 포커스 가두기, reduced-motion 스크롤", () => {
  const modal = read("../components/planner/ShareModal.tsx");
  assert.match(modal, /opener\?\.focus/);
  assert.match(modal, /e\.key !== "Tab"/);
  assert.match(read("../components/PlannerWorkspace.tsx"), /prefers-reduced-motion: reduce/);
  assert.match(read("../components/planner/PrepTab.tsx"), /prefers-reduced-motion: reduce/);
});
