import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { canAcceptInvite, canDo, isValidInviteEmail, mergeEditorSave, normalizeEmail, stateForRole } from "../lib/coedit";
import { getDemoTrip } from "../lib/data/trip";
import type { TripState } from "../lib/types";

const read = (f: string) => readFileSync(new URL(f, import.meta.url), "utf8");

function poisoned(): TripState {
  const s = getDemoTrip();
  s.trip.privateMemo = "MARK_PRIVATE_MEMO";
  s.trip.budgetNote = "MARK_BUDGET_NOTE";
  s.trip.visibility = "public";
  s.days[0].items = [{ id: "i1", time: "09:00", text: "공항", note: "MARK_ITEM_NOTE", publicNote: "", done: false, isPublic: true }];
  s.stays.forEach((st) => { st.notePrivate = "MARK_STAY_NOTE"; });
  s.bookings.forEach((b) => { b.notePrivate = "MARK_BOOKING_NOTE"; });
  s.expenses = [{ id: "e1", dayId: null, name: "MARK_EXPENSE", amount: 10000, currency: "KRW", categoryId: "g1", payer: "MARK_PAYER", spentOn: "" }];
  return s;
}

test("권한 경계: 편집자는 일정·비용만, 삭제·공유·멤버·여행기·안·예약번호는 소유자만", () => {
  for (const action of ["view", "edit", "expenses"] as const) assert.equal(canDo("editor", action), true, action);
  for (const action of ["delete", "share", "members", "posts", "options", "secrets"] as const) {
    assert.equal(canDo("editor", action), false, action);
    assert.equal(canDo("owner", action), true, action);
  }
  assert.equal(canDo(null, "view"), false);
});

test("초대 수락: 초대받은 Google 계정 이메일과 같을 때만 (대소문자 무시)", () => {
  assert.equal(normalizeEmail("  Friend@Example.COM "), "friend@example.com");
  assert.equal(isValidInviteEmail("friend@example.com"), true);
  assert.equal(isValidInviteEmail("not-an-email"), false);
  assert.equal(canAcceptInvite("friend@example.com", "Friend@example.com"), true);
  assert.equal(canAcceptInvite("friend@example.com", "other@example.com"), false);
  assert.equal(canAcceptInvite("friend@example.com", null), false);
});

test("편집자 상태: 개인 메모는 빠지고 비용·지출은 공유된다", () => {
  const view = stateForRole(poisoned(), "editor");
  const json = JSON.stringify(view);
  for (const marker of ["MARK_PRIVATE_MEMO", "MARK_BUDGET_NOTE", "MARK_ITEM_NOTE", "MARK_STAY_NOTE", "MARK_BOOKING_NOTE"]) {
    assert.equal(json.includes(marker), false, `누출: ${marker}`);
  }
  assert.equal(json.includes("MARK_EXPENSE"), true);
  assert.equal(json.includes("MARK_PAYER"), true);
  assert.equal(stateForRole(poisoned(), "owner").trip.privateMemo, "MARK_PRIVATE_MEMO");
});

test("편집자 저장 병합: 비워 보낸 소유자 전용 필드·공개 범위·제휴가 되살아난다", () => {
  const existing = poisoned();
  const incoming = stateForRole(existing, "editor");
  incoming.trip.title = "편집자가 바꾼 제목";
  incoming.trip.visibility = "private";
  const merged = mergeEditorSave(incoming, existing);
  assert.equal(merged.trip.title, "편집자가 바꾼 제목");
  assert.equal(merged.trip.privateMemo, "MARK_PRIVATE_MEMO");
  assert.equal(merged.trip.visibility, "public");
  assert.equal(merged.days[0].items[0].note, "MARK_ITEM_NOTE");
  assert.equal(merged.bookings[0]?.notePrivate, "MARK_BOOKING_NOTE");
});

test("라우트 경계: 예약번호·공유·여행기·안은 소유자 전용, 일정·비용은 편집자 허용", () => {
  const secret = read("../app/api/trips/[id]/bookings/[bookingId]/secret/route.ts");
  assert.match(secret, /getOwnedTripRow/);
  assert.equal(secret.includes("getTripAccess"), false);
  for (const f of ["../app/api/trips/[id]/share/route.ts", "../app/api/trips/[id]/posts/route.ts", "../app/api/trips/[id]/options/route.ts"]) {
    assert.match(read(f), /getOwnedTripRow/, f);
  }
  for (const f of ["../app/api/trips/[id]/items/route.ts", "../app/api/trips/[id]/expenses/route.ts", "../app/api/trips/[id]/bookings/route.ts", "../app/api/trips/[id]/checklist/route.ts"]) {
    assert.match(read(f), /getTripAccess/, f);
  }
  const bookings = read("../app/api/trips/[id]/bookings/route.ts");
  assert.match(bookings, /secrets.*access\.role === "owner"/);
  const trip = read("../app/api/trips/[id]/route.ts");
  assert.match(trip, /version_conflict/);
  assert.match(trip, /mergeEditorSave/);
  assert.match(trip, /deleteTripRow/);
});

test("마이그레이션·UI: 멤버 테이블, 초대 수락, 회수, 충돌 안내가 있다", () => {
  const migration = read("../db/migrations/0004_coedit.sql");
  assert.match(migration, /tp_trip_members/);
  assert.match(migration, /UNIQUE \(trip_id, email\)/);
  assert.match(read("../components/planner/CoeditPanel.tsx"), /편집 초대/);
  assert.match(read("../components/MyTrips.tsx"), /수락하고 편집/);
  assert.match(read("../components/PlannerWorkspace.tsx"), /version-conflict/);
  assert.match(read("../lib/server/members.ts"), /CREATE TABLE IF NOT EXISTS tp_trip_members/);
});
