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
