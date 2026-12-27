import test from "node:test";
import assert from "node:assert/strict";
import { fillAffiliateTemplate, isValidAdSenseClientId } from "../lib/monetization";

test("AdSense 게시자 ID는 ca-pub 형식만 허용한다", () => {
  assert.equal(isValidAdSenseClientId("ca-pub-1234567890123456"), true);
  assert.equal(isValidAdSenseClientId("pub-1234567890123456"), false);
  assert.equal(isValidAdSenseClientId(""), false);
  assert.equal(isValidAdSenseClientId("ca-pub-abc"), false);
});

test("제휴 링크 템플릿의 {city}를 치환하고 잘못된 주소는 버린다", () => {
  assert.equal(
    fillAffiliateTemplate("https://example.com/search?q={city}", "멜버른"),
    `https://example.com/search?q=${encodeURIComponent("멜버른")}`,
  );
  assert.equal(fillAffiliateTemplate("", "멜버른"), null);
  assert.equal(fillAffiliateTemplate("javascript:alert(1)", "멜버른"), null);
  assert.equal(fillAffiliateTemplate("not a url", "멜버른"), null);
});

import { operatorAffiliateLinksForTrip } from "../lib/monetization";

test("운영자 제휴 링크는 관리자 제공 공개 여행에만 붙는다", () => {
  process.env.NEXT_PUBLIC_AFFILIATE_HOTEL_URL = "https://example.com/hotel?q={city}";
  try {
    // 일반 사용자 여행 블로그 등: 기본값은 붙이지 않음
    assert.deepEqual(operatorAffiliateLinksForTrip("멜버른"), []);
    assert.deepEqual(operatorAffiliateLinksForTrip("멜버른", { isOperatorTrip: false }), []);
    // 관리자 제공 공개 여행: 환경변수 링크가 우선하고 나머지는 멜버른 기본 링크
    const links = operatorAffiliateLinksForTrip("멜버른", { isOperatorTrip: true });
    assert.equal(links.length, 6);
    assert.match(links[0].label, /멜버른 숙소 검색해서 예약하기/);
    assert.match(links[0].url, /q=%EB%A9%9C%EB%B2%84%EB%A5%B8/);
    // 다른 도시에는 멜버른 기본 링크를 붙이지 않는다
    const other = operatorAffiliateLinksForTrip("시드니", { isOperatorTrip: true });
    assert.equal(other.length, 1);
  } finally {
    delete process.env.NEXT_PUBLIC_AFFILIATE_HOTEL_URL;
  }
});

import { adminDayAffiliateLinks, adminStayAffiliateLinks } from "../lib/monetization";

test("숙소 인라인 링크는 지역에 맞는 숙소만 붙는다", () => {
  const mel = adminStayAffiliateLinks("멜버른 CBD", { isOperatorTrip: true });
  assert.deepEqual(
    mel.map((l) => l.url),
    [
      "https://3ha.in/r/1186497",
      "https://3ha.in/r/1178541",
      "https://3ha.in/r/1178533",
      "https://3ha.in/r/1178521",
    ],
  );
  const pc = adminStayAffiliateLinks("포트 캠벨", { isOperatorTrip: true });
  assert.deepEqual(pc.map((l) => l.url), ["https://3ha.in/r/1186500", "https://3ha.in/r/1178527"]);
  assert.deepEqual(adminStayAffiliateLinks("시드니", { isOperatorTrip: true }), []);
  // 일반 사용자 여행에는 붙지 않는다
  assert.deepEqual(adminStayAffiliateLinks("멜버른 CBD"), []);
  assert.deepEqual(adminStayAffiliateLinks("멜버른 CBD", { isOperatorTrip: false }), []);
});

test("일자별 인라인 링크는 그날 일정 키워드에 맞게 붙는다", () => {
  const op = { isOperatorTrip: true };
  assert.deepEqual(
    adminDayAffiliateLinks({ no: 1, title: "공항에서 호텔까지", summary: "인천 출발 · 멜버른 밤 도착" }, op).map((l) => l.url),
    ["https://3ha.in/r/1186509", "https://3ha.in/r/1178555"],
  );
  assert.deepEqual(
    adminDayAffiliateLinks({ no: 2, title: "펭귄을 만나는 긴 하루", summary: "브라이튼 포함 필립 아일랜드 투어" }, op).map((l) => l.url),
    ["https://3ha.in/r/1178553"],
  );
  assert.deepEqual(
    adminDayAffiliateLinks({ no: 4, title: "해안도로와 짧은 숲 산책", stay: "포트 캠벨" }, op).map((l) => l.url),
    ["https://3ha.in/r/1186508", "https://3ha.in/r/1186500", "https://3ha.in/r/1178527"],
  );
  assert.deepEqual(
    adminDayAffiliateLinks({ no: 6, title: "퍼핑 빌리와 수요일 야시장" }, op).map((l) => l.url),
    ["https://3ha.in/r/1178561"],
  );
  assert.deepEqual(
    adminDayAffiliateLinks({ no: 8, title: "호텔 조식 먹고 느긋하게 퇴실", summary: "밤 출국" }, op).map((l) => l.url),
    ["https://3ha.in/r/1186509"],
  );
  assert.deepEqual(adminDayAffiliateLinks({ no: 3, title: "시장과 축제, 선택해서 즐기기" }, op), []);
  assert.deepEqual(adminDayAffiliateLinks({ no: 2, title: "필립 아일랜드 투어" }), []);
});
