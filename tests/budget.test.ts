import test from "node:test";
import assert from "node:assert/strict";
import { getDemoTrip } from "../lib/data/trip";
import { summarizeBudget, travelersOf, formatMoney } from "../lib/budget";

test("summarizeBudget: 멜버른 샘플 — 계획 735만원, 지출 316,920원, 2인 N빵", () => {
  const s = getDemoTrip();
  const b = summarizeBudget(s);
  assert.equal(b.planKrw, 7_350_000);
  assert.equal(b.spentKrw, 78_120 + 118_800 + 120_000);
  assert.equal(b.paidKrw, b.spentKrw);
  assert.equal(b.unpaidKrw, 0);
  assert.equal(b.travelers, 2);
  assert.equal(b.spentPerPersonKrw, Math.round(b.spentKrw / 2));
  assert.equal(b.byDay.d1, 78_120);
  assert.equal(b.byDay.d6, 118_800);
  assert.equal(b.byDay.none, 120_000);
  assert.equal(b.byPayer["본인"], 78_120 + 120_000);
  assert.equal(b.byPayer["동행"], 118_800);
  assert.equal(b.byCategory.g5.spentKrw, 78_120);
  assert.equal(b.remainingKrw, 7_350_000 - 316_920);
});

test("summarizeBudget: paid=false 지출은 미결제로 집계된다", () => {
  const s = getDemoTrip();
  s.expenses[0].paid = false;
  const b = summarizeBudget(s);
  assert.equal(b.unpaidKrw, 78_120);
  assert.equal(b.unpaidCount, 1);
  assert.equal(b.paidKrw, 118_800 + 120_000);
  assert.equal(b.spentKrw, 78_120 + 118_800 + 120_000);
});

test("travelersOf: 잘못된 값은 1명으로 보정", () => {
  const s = getDemoTrip();
  s.trip.travelers = 0;
  assert.equal(travelersOf(s), 1);
  s.trip.travelers = -3;
  assert.equal(travelersOf(s), 1);
  s.trip.travelers = 4;
  assert.equal(travelersOf(s), 4);
});

test("formatMoney: 통화별 표기", () => {
  assert.equal(formatMoney(120000, "KRW"), "120,000원");
  assert.equal(formatMoney(86.8, "AUD"), "A$86.8");
  assert.equal(formatMoney(10, "EUR"), "€10");
  assert.equal(formatMoney(1500, "XYZ"), "1,500 XYZ");
});
