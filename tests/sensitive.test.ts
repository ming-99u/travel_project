import test from "node:test";
import assert from "node:assert/strict";
import { redactDeep, redactSensitive, scanSensitive } from "../lib/sensitive";
import demo from "../lib/data/demo-trip.json";

test("이메일·전화·PNR·예약번호 형태를 잡는다", () => {
  const text = "문의 abc@example.com 또는 010-1234-5678, 예약 AB12CD / #123456 확인";
  const kinds = new Set(scanSensitive(text).map((f) => f.kind));
  for (const k of ["email", "phone", "pnr", "booking-ref"]) {
    assert.ok(kinds.has(k as never), `${k} 를 잡아야 한다`);
  }
});

test("여권번호·주민번호·카드번호 형태를 잡는다", () => {
  assert.ok(scanSensitive("여권 M12345678").some((f) => f.kind === "passport"));
  assert.ok(scanSensitive("주민 900101-1234567").some((f) => f.kind === "resident-id"));
  assert.ok(scanSensitive("카드 4111 1111 1111 1111").some((f) => f.kind === "card"));
});

test("일반 여행 문장은 0건", () => {
  const text = "KE409 인천 2/19(금) 08:00 출발 · 멜버른 7박 8일 · SkyBus A$86.80 · 2027-02-19";
  assert.equal(scanSensitive(text).length, 0);
});

test("비식별 데모 시드 전체에서 0건", () => {
  assert.equal(scanSensitive(JSON.stringify(demo)).length, 0);
});

test("redactSensitive 는 원문을 남기지 않는다", () => {
  const r = redactSensitive("메일 abc@example.com 로 연락");
  assert.equal(r.redacted, 1);
  assert.ok(!r.text.includes("abc@example.com"));
  assert.ok(r.text.includes("•••"));
});

test("redactDeep 은 중첩 객체·배열까지 마스킹한다", () => {
  const r = redactDeep({ a: ["x AB12CD y"], b: { c: "010-1234-5678" } });
  assert.equal(r.redacted, 2);
  assert.ok(!JSON.stringify(r.value).includes("AB12CD"));
  assert.ok(!JSON.stringify(r.value).includes("010-1234-5678"));
});
