import test from "node:test";
import assert from "node:assert/strict";
import { expenseKrw, settle, sumByPayer } from "../lib/settle";

test("두 사람이면 한 명이 차액을 정산한다", () => {
  const out = settle({ 본인: 198120, 동행: 118800 });
  assert.deepEqual(out, [["동행", "본인", 39660]]);
});

test("결제자가 한 명이거나 없으면 정산할 것이 없다", () => {
  assert.deepEqual(settle({ 본인: 10000 }), []);
  assert.deepEqual(settle({}), []);
});

test("세 사람도 합계가 맞게 나눠 받는다", () => {
  const out = settle({ a: 30000, b: 0, c: 0 });
  const total = out.reduce((s, [, , amt]) => s + amt, 0);
  assert.equal(total, 20000);
  assert.equal(out.length, 2);
});

test("지출 목록에서 결제자별 합계와 환산을 구한다", () => {
  const by = sumByPayer([
    { payer: "본인", amountKrw: 1000 },
    { payer: "동행", amountKrw: 500 },
    { payer: "본인", amountKrw: 250 },
  ]);
  assert.deepEqual(by, { 본인: 1250, 동행: 500 });
  assert.equal(expenseKrw(86.8, "AUD", { AUD: 900 }), 78120);
  assert.equal(expenseKrw(120000, "KRW", { AUD: 900 }), 120000);
});
