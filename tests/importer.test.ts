import test from "node:test";
import assert from "node:assert/strict";
import { ImportError, extractStateFromHtml, parsePlannerInput } from "../lib/importer";

const sample = {
  savedAt: 1,
  trip: { title: "테스트 여행", subtitle: "2인 여행 · 귀국 다음 날", start: "2027-03-01", end: "2027-03-03", tagline: "여유", note: "현지 시각" },
  days: [
    {
      id: "d2",
      date: "2027-03-02",
      title: "둘째 날",
      summary: "이동",
      route: "렌터카로 이동",
      stay: "숙소B",
      food: "",
      items: [{ id: "i2", time: "09:00", text: "출발 · 메일 abc@example.com", note: "연락처 010-1234-5678 / PNR AB12CD", done: false, exp: [], tags: [] }],
      tips: [{ id: "t2", title: "팁", text: "아침은 가볍게", tags: [] }],
    },
    {
      id: "d1",
      date: "2027-03-01",
      title: "첫날",
      summary: "출발",
      route: "인천 → 공항",
      stay: "숙소A",
      food: "",
      items: [{ id: "i1", time: "08:00", text: "KE409 인천 출발", note: "", done: false, exp: [{ name: "커피", amt: 5, cur: "AUD", cat: "g1", payer: "본인" }], tags: [] }],
      tips: [],
    },
    {
      id: "d3",
      date: "2027-03-03",
      title: "셋째 날",
      summary: "귀국",
      route: "공항 → 인천",
      stay: "",
      food: "",
      items: [{ id: "i3", time: "22:00", text: "KE410 출발", note: "", done: false, exp: [], tags: [] }],
      tips: [],
    },
  ],
  stays: [
    { id: "s1", period: "3/1 → 3/2", place: "숙소A", note: "조식" },
    { id: "s2", period: "3/2 → 3/3", place: "숙소B", note: "" },
  ],
  bookings: [{ id: "b1", prio: "1", name: "항공", date: "3/1", status: 0, note: "예약번호 #123456 확인 메일 abc@example.com" }],
  checklists: [{ id: "c1", title: "준비", items: [{ id: "c1a", text: "여권", done: false }] }],
  budget: [{ id: "g1", name: "항공", plan: 100, note: "" }],
  budgetNote: "참고",
  staysNote: "",
  sources: [{ id: "r1", title: "공식", url: "https://example.com", note: "" }],
  memo: "개인 메모",
  plans: [],
  activePlan: "",
  fx: { AUD: 900 },
  people: [],
  extraExp: [{ name: "기념품", amt: 20, cur: "AUD", cat: "g1", payer: "본인", date: "2027-03-02" }],
};

test("JSON 문자열을 TripState 로 정규화하고 민감정보를 지운다", () => {
  const { state, report } = parsePlannerInput(JSON.stringify(sample), { now: 1700000000000 });
  assert.equal(report.sourceKind, "json");
  // 날짜 오름차순 정렬 + 일차 번호 재부여
  assert.deepEqual(state.days.map((d) => d.id), ["d1", "d2", "d3"]);
  assert.deepEqual(state.days.map((d) => d.no), [1, 2, 3]);
  assert.ok(report.warnings.some((w) => w.includes("날짜 오름차순")));
  // 민감정보 마스킹
  assert.equal(report.totalRedacted, 5);
  const d2 = state.days[1];
  assert.ok(!d2.items[0].text.includes("abc@example.com"));
  assert.ok(!d2.items[0].note.includes("010-1234-5678"));
  assert.ok(!d2.items[0].note.includes("AB12CD"));
  assert.ok(!state.bookings[0].notePrivate.includes("#123456"));
  // 건수
  assert.deepEqual(report.counts, {
    days: 3,
    items: 3,
    tips: 1,
    bookings: 1,
    checklists: 1,
    checklistItems: 1,
    budget: 1,
    stays: 2,
    sources: 1,
    expenses: 2,
  });
  // 파생: 구간 카드(숙소 2 + 귀국), 이동수단, 항공(KE409·KE410), 동행
  assert.equal(state.segments.length, 3);
  assert.equal(state.segments[2].kind, "return");
  assert.equal(state.segments[0].nights, 1);
  assert.equal(state.transfers.length, 2);
  assert.deepEqual(state.flights.map((f) => f.flightNo), ["KE409", "KE410"]);
  assert.equal(state.parties[0].name, "2인 여행");
  // 예산 만원 → 원
  assert.equal(state.budget[0].planKrw, 1000000);
  assert.equal(state.trip.privateMemo, "개인 메모");
  assert.equal(state.trip.country, null);
});

test("HTML 에서 state JSON 만 꺼낸다 (스크립트는 실행하지 않음)", () => {
  const html = `<html><body><script>window.__pwned = true<\/script><script type="application/json" id="state">${JSON.stringify(sample)}<\/script></body></html>`;
  assert.equal((extractStateFromHtml(html) as { trip: { title: string } }).trip.title, "테스트 여행");
  const { report } = parsePlannerInput(html);
  assert.equal(report.sourceKind, "html_state");
});

test("잘못된 파일은 ImportError 로 알려 준다", () => {
  assert.throws(() => parsePlannerInput("<html>no state here</html>"), ImportError);
  assert.throws(() => parsePlannerInput(""), ImportError);
  assert.throws(() => parsePlannerInput('{"trip":{}}'), ImportError);
  assert.throws(() => parsePlannerInput("{broken json"), ImportError);
});
