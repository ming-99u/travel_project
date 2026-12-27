import test from "node:test";
import assert from "node:assert/strict";
import { getDemoTrip } from "../lib/data/trip";
import { buildDay, buildHub } from "../lib/public/build";
import {
  addPick,
  picksForDay,
  plannerSearchLinks,
  publicPicks,
  removePick,
  togglePickStatus,
  validatePickInput,
} from "../lib/picks";
import { operatorAffiliateLinksForTrip } from "../lib/monetization";

test("골라놓기 저장·일자별 목록·상태 토글·삭제", () => {
  const state = getDemoTrip();
  const day = state.days[1];
  const r = addPick(
    state,
    { dayId: day.id, category: "tour", label: "필립 아일랜드 투어", url: "https://example.com/tour", memo: "펭귄" },
    { id: "pick-test-1", today: "2026-12-27" },
  );
  assert.equal(r.ok, true);
  const list = picksForDay(state, day.id);
  assert.equal(list.length, 1);
  assert.equal(list[0].status, "picked");
  assert.equal(list[0].createdAt, "2026-12-27");
  assert.equal(picksForDay(state, state.days[0].id).length, 0);

  assert.equal(togglePickStatus(state, "pick-test-1"), "booked");
  assert.equal(togglePickStatus(state, "pick-test-1"), "picked");
  assert.equal(togglePickStatus(state, "없음"), null);

  assert.equal(removePick(state, "pick-test-1"), true);
  assert.equal(picksForDay(state, day.id).length, 0);
  assert.equal(removePick(state, "pick-test-1"), false);
});

test("골라놓기 검증 — 이름·링크 필수, 쿠팡·잘못된 주소 거부", () => {
  assert.equal(validatePickInput({ dayId: "d1", category: "hotel", label: "", url: "https://example.com" }).ok, false);
  assert.equal(validatePickInput({ dayId: "d1", category: "hotel", label: "숙소", url: "" }).ok, false);
  assert.equal(validatePickInput({ dayId: "d1", category: "hotel", label: "숙소", url: "javascript:alert(1)" }).ok, false);
  assert.equal(validatePickInput({ dayId: "d1", category: "hotel", label: "숙소", url: "https://www.coupang.com/x" }).ok, false);
  assert.equal(validatePickInput({ dayId: "d1", category: "car", label: "렌터카", url: "https://example.com/car" }).ok, true);
});

test("계획 검색 링크는 전부 세시간전 제휴 링크 — 템플릿 없는 도시는 일반 링크로 대체하지 않는다", () => {
  const mel = plannerSearchLinks("멜버른");
  assert.equal(mel.length, 6);
  assert.ok(mel.every((l) => l.url.startsWith("https://3ha.in/")));
  // 템플릿이 없는 도시는 빈 배열 (비제휴 예약 링크 폴백 없음)
  assert.deepEqual(plannerSearchLinks("시드니"), []);
  assert.deepEqual(plannerSearchLinks(""), []);
});

test("골라놓기와 운영자 제휴 링크는 일반 사용자 공개 글에 나가지 않는다", () => {
  const state = getDemoTrip();
  addPick(state, {
    dayId: state.days[0].id,
    category: "hotel",
    label: "MARK_PICK_LABEL",
    url: "https://example.com/mark-pick",
  });
  // 공개 허브·일차 DTO에 골라놓기가 포함되지 않는다
  const all = JSON.stringify({ hub: buildHub(state), day: buildDay(state, 1) });
  assert.ok(!all.includes("MARK_PICK_LABEL"));
  assert.ok(!all.includes("mark-pick"));
  // 공개 공유 기본값은 숨김, 관리자·명시 공유일 때만 본인 저장분 표시
  assert.deepEqual(publicPicks(state), []);
  assert.deepEqual(publicPicks(state, { sharePicks: false }), []);
  assert.equal(publicPicks(state, { sharePicks: true }).length, 1);
  assert.equal(publicPicks(state, { isOperatorTrip: true }).length, 1);
  // 운영자 제휴 검색 링크는 일반 사용자 블로그에 붙지 않는다 (기존 규칙 유지)
  assert.deepEqual(operatorAffiliateLinksForTrip("멜버른"), []);
  assert.deepEqual(operatorAffiliateLinksForTrip("멜버른", { isOperatorTrip: false }), []);
});
