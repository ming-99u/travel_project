import test from "node:test";
import assert from "node:assert/strict";
import { getDemoTrip } from "../lib/data/trip";
import { buildInfographicModel } from "../lib/infographic/model";
import { buildDay, buildHub } from "../lib/public/build";
import { scanSensitive } from "../lib/sensitive";
import type { TripState } from "../lib/types";

/** 비공개로 남아야 하는 모든 필드에 표식을 심는다 — 공개 DTO·인포그래픽 모델에 나오면 실패 */
function poison(state: TripState): TripState {
  state.trip.privateMemo = "MARK_PRIVATE_MEMO";
  state.trip.budgetNote = "MARK_BUDGET_NOTE";
  state.bookings.forEach((b, i) => {
    b.name = `MARK_BOOKING_${i}`;
    b.notePrivate = "MARK_BOOKING_NOTE";
  });
  state.expenses.forEach((e, i) => {
    e.name = `MARK_EXPENSE_${i}`;
  });
  state.budget.forEach((b) => {
    b.note = "MARK_BUDGET_CAT_NOTE";
  });
  state.stays.forEach((s) => {
    s.namePrivate = "MARK_STAY_NAME";
    s.notePrivate = "MARK_STAY_NOTE";
  });
  state.checklists.forEach((g) =>
    g.items.forEach((it) => {
      if (!it.isPublic) it.text = `MARK_CHECK_${it.id}`;
    }),
  );
  state.days.forEach((d) => {
    d.items.forEach((it) => {
      it.note = it.publicNote ? "MARK_PRIVATE_NOTE" : "MARK_ITEM_NOTE";
    });
    d.tips.forEach((t) => {
      if (!t.isPublic) t.text = "MARK_TIP";
    });
  });
  return state;
}

test("공개 허브·일차 DTO 와 인포그래픽 모델에는 비공개 필드가 한 글자도 나오지 않는다", () => {
  const state = poison(getDemoTrip());
  const hub = buildHub(state);
  const days = state.days.map((d) => buildDay(state, d.no));
  const model = buildInfographicModel(state, {});
  const all = JSON.stringify({ hub, days, model });
  assert.ok(!all.includes("MARK_"), "비공개 표식이 공개 산출물에 나왔다");
  assert.equal(scanSensitive(all).length, 0);
});

test("허브는 공개 항목만 담는다", () => {
  const state = getDemoTrip();
  const hub = buildHub(state);
  assert.equal(hub.seriesNo, 0);
  assert.equal(hub.itineraryTable.length, 8);
  assert.equal(hub.toc.length, 8);
  assert.equal(hub.staysTable.length, 4);
  assert.equal(hub.checklist.reduce((a, g) => a + g.items.length, 0), 8);
  assert.equal(hub.hasAffiliate, true);
  assert.equal(hub.affiliates.length, 1);
  assert.ok(hub.staysTable.every((s) => !s.name.includes("1박") && !s.name.includes("2박")));
  assert.ok(!JSON.stringify(hub).includes("bookings"));
});

test("일차 글은 그날의 공개 항목·팁·제휴만 담고 이전/다음을 잇는다", () => {
  const state = getDemoTrip();
  const d2 = buildDay(state, 2);
  assert.ok(d2);
  assert.equal(d2.seriesNo, 2);
  assert.equal(d2.prev?.no, 1);
  assert.equal(d2.next?.no, 3);
  assert.equal(d2.hasAffiliate, true); // 2일차(필립 아일랜드)에 클룩 슬롯
  assert.ok(d2.tips.length > 0);
  const d1 = buildDay(state, 1);
  assert.ok(d1);
  assert.equal(d1.prev, null);
  assert.equal(d1.hasAffiliate, false);
  assert.equal(buildDay(state, 99), null);
});

test("인포그래픽 모델: 같은 도시 합치기 · 이동수단 재연결 · 금액 기본 비표시", () => {
  const state = getDemoTrip();
  const merged = buildInfographicModel(state, {});
  assert.equal(merged.segments.length, 4); // 멜버른 3박 + 포트 캠벨 1박 + 멜버른 3박 + 귀국
  assert.equal(merged.segments[2].nights, 3);
  assert.equal(merged.segments[2].daysLabel, "5~7일차");
  assert.equal(merged.transfers.length, 3);
  assert.deepEqual(merged.transfers.map((t) => t.mode), ["car", "car", "flight"]);
  assert.equal(merged.transfers[0].durationLabel, "약 3시간");
  assert.equal(merged.flights.length, 2);
  assert.ok(merged.flights.every((f) => f.price === null));
  assert.equal(merged.hasAmounts, false);
  const text = JSON.stringify(merged);
  assert.ok(!text.includes("86.8") && !text.includes("120000") && !text.includes("7,350,000"));

  const split = buildInfographicModel(state, { mergeSameCity: false });
  assert.equal(split.segments.length, 5);
  assert.deepEqual(split.transfers.map((t) => t.mode), ["car", "car", "bus", "flight"]);
});

test("금액 표시는 옵션을 켜고 항공 1인 금액이 있을 때만 나온다", () => {
  const state = getDemoTrip();
  state.flights[0].pricePerPersonKrw = 789000;
  assert.equal(buildInfographicModel(state, {}).flights[0].price, null);
  const on = buildInfographicModel(state, { includeAmounts: true });
  assert.match(on.flights[0].price ?? "", /789,000원/);
  assert.equal(on.hasAmounts, true);
});

test("템플릿 3종과 데이터 해시", () => {
  const state = getDemoTrip();
  const ivory = buildInfographicModel(state, { template: "ivory-editorial" });
  const dark = buildInfographicModel(state, { template: "dark" });
  const minimal = buildInfographicModel(state, { template: "minimal" });
  assert.notEqual(ivory.dataHash, dark.dataHash);
  assert.ok(minimal.segments.every((s) => s.color === "#111111"));
  assert.equal(minimal.transfers[0].modeLabel, "렌터카");
  const og = buildInfographicModel(state, { preset: "og" });
  assert.equal(og.width, 2000);
  assert.equal(og.height, 1050);
  assert.equal(og.compact, true);
  assert.ok(ivory.subtitle.includes("7박 8일"));
});
