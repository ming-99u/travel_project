import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { getDemoTrip } from "../lib/data/trip";
import { buildShareView } from "../lib/share";
import { buildItineraryHtml, buildItineraryIcs, buildItineraryText, exportFileName } from "../lib/itinerary-export";
import { parseBookingPaste } from "../lib/booking-paste";
import type { TripState } from "../lib/types";

const read = (f: string) => readFileSync(new URL(f, import.meta.url), "utf8");

function poisonedView() {
  const s: TripState = getDemoTrip();
  s.trip.privateMemo = "MARK_PRIVATE_MEMO";
  s.stays.forEach((st) => { st.namePrivate = "MARK_STAY_PRIVATE"; st.notePrivate = "MARK_STAY_NOTE"; });
  s.bookings.forEach((b) => { b.notePrivate = "MARK_BOOKING_NOTE"; });
  s.expenses.forEach((e) => { e.name = "MARK_EXPENSE"; e.payer = "MARK_PAYER"; });
  s.days[0].title = "<script>alert(1)</script>";
  return buildShareView(s);
}

test("오프라인 내보내기: 비공개·지출 내역이 txt/html/ics 어디에도 없다", () => {
  const view = poisonedView();
  for (const out of [buildItineraryText(view), buildItineraryHtml(view), buildItineraryIcs(view, new Date("2026-12-31T00:00:00Z"))]) {
    for (const marker of ["MARK_PRIVATE_MEMO", "MARK_STAY_PRIVATE", "MARK_STAY_NOTE", "MARK_BOOKING_NOTE", "MARK_EXPENSE", "MARK_PAYER"]) {
      assert.equal(out.includes(marker), false, `누출: ${marker}`);
    }
  }
});

test("인쇄용 HTML: 이스케이프·인쇄 CSS·외부 자원 없음", () => {
  const html = buildItineraryHtml(poisonedView());
  assert.equal(html.includes("<script>alert(1)</script>"), false);
  assert.match(html, /&lt;script&gt;/);
  assert.match(html, /@media print/);
  assert.equal(/https?:\/\//.test(html), false);
  assert.match(html, /1일차/);
});

test("캘린더 .ics: 종일 일차 + 시간 일정, CRLF", () => {
  const view = poisonedView();
  view.days[0].items = [{ time: "09:30", text: "공항, 출발; 확인", publicNote: "", placeName: "", address: "", lat: null, lng: null }];
  const ics = buildItineraryIcs(view, new Date("2026-12-31T00:00:00Z"));
  assert.match(ics, /BEGIN:VCALENDAR\r\n/);
  assert.match(ics, /DTSTART;VALUE=DATE:\d{8}/);
  assert.match(ics, /DTSTART:\d{8}T093000/);
  assert.match(ics, /공항\\, 출발\\; 확인/);
  assert.match(exportFileName(view, "ics"), /\.ics$/);
});

test("예약 메일 파싱: 이름·날짜·확인번호, 이메일·전화는 결과에 없음", () => {
  const r = parseBookingPaste(
    "제목: [예약 확정] 멜버른 시내 호텔\n안녕하세요 고객님\n호텔명: 시내 아파트 호텔\n체크인: 2027년 2월 19일\n확인번호: ABC12345\n문의 someone@example.com 010-1234-5678",
  );
  assert.equal(r.name, "시내 아파트 호텔");
  assert.equal(r.dateLabel, "2027.02.19");
  assert.equal(r.confirmationNo, "ABC12345");
  assert.equal(r.kind, "stay");
  assert.equal(JSON.stringify(r).includes("someone@example.com"), false);
  assert.equal(JSON.stringify(r).includes("010-1234-5678"), false);
});

test("예약 메일 파싱: 항공편 번호와 빈 입력 폴백", () => {
  const r = parseBookingPaste("항공 예약이 확정됐어요\nKE123 인천 출발 2027-02-19\nPNR: XY9K2P");
  assert.equal(r.kind, "flight");
  assert.match(r.name, /KE123/);
  assert.equal(r.confirmationNo, "XY9K2P");
  const empty = parseBookingPaste("");
  assert.equal(empty.name, "예약");
  assert.deepEqual(empty.found, []);
});

test("화면 연결: 공유 모달·공유 페이지 내보내기, 초대 문구, 붙여넣기 원문 비움", () => {
  assert.match(read("../components/planner/ShareModal.tsx"), /오프라인·인쇄용 일정/);
  assert.match(read("../app/s/[token]/page.tsx"), /<ExportButtons view=\{view\} \/>/);
  const share = read("../components/planner/ShareTab.tsx");
  assert.match(share, /초대 문구 복사/);
  assert.match(share, /navigator\.share/);
  const bookings = read("../components/planner/BookingsTab.tsx");
  assert.match(bookings, /서버로 보내거나 저장하지 않고/);
  assert.match(bookings, /setPaste\(""\); setParsed\(null\)/);
  // 파싱은 로컬 순수 함수 — 네트워크 호출이 없어야 한다
  assert.equal(/fetch\(/.test(read("../lib/booking-paste.ts")), false);
  assert.equal(/fetch\(/.test(read("../lib/itinerary-export.ts")), false);
  // chip 터치 영역 44px — 모바일 미디어쿼리 덮어쓰기까지 포함
  const css = read("../app/globals.css");
  assert.equal(/\.chip \{[^}]*min-height: 40px/.test(css), false);
});
