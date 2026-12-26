import test from "node:test";
import assert from "node:assert/strict";
import {
  AFFILIATE_REL,
  guardAffiliateUrl,
  hasAffiliateInvariant,
  isCoupangUrl,
  toRenderableAffiliates,
} from "../lib/affiliate";

test("쿠팡 링크는 거부한다", () => {
  assert.equal(isCoupangUrl("https://www.coupang.com/vp/products/123"), true);
  assert.equal(isCoupangUrl("https://link.coupang.com/a/abc"), true);
  assert.equal(isCoupangUrl("https://coupa.ng/abc"), false);
  const r = guardAffiliateUrl("https://www.coupang.com/vp/products/123");
  assert.equal(r.ok, false);
  assert.equal(r.partner, "coupang");
});

test("일반 제휴사 링크는 파트너를 추정해 통과시킨다", () => {
  assert.equal(guardAffiliateUrl("https://www.agoda.com/ko-kr/hotel").partner, "agoda");
  assert.equal(guardAffiliateUrl("https://www.klook.com/ko/activity/123").partner, "klook");
  assert.equal(guardAffiliateUrl("https://www.myrealtrip.com/offers/123").partner, "myrealtrip");
  assert.equal(guardAffiliateUrl("not a url").ok, false);
  assert.equal(guardAffiliateUrl("javascript:alert(1)").ok, false);
});

test("렌더 목록은 쿠팡·비활성 링크를 빼고 rel 을 강제한다", () => {
  const list = toRenderableAffiliates([
    { id: "1", partner: "agoda", label: "숙소 보기", url: "https://www.agoda.com/ko-kr/", isActive: true },
    { id: "2", partner: "coupang", label: "쿠팡", url: "https://www.coupang.com/x", isActive: true },
    { id: "3", partner: "klook", label: "꺼둔 링크", url: "https://www.klook.com/", isActive: false },
    { id: "4", label: "파트너 자동", url: "https://www.klook.com/ko/activity/1", isActive: true },
  ]);
  assert.deepEqual(list.map((l) => l.id), ["1", "4"]);
  for (const l of list) {
    assert.equal(l.rel, AFFILIATE_REL);
    assert.equal(l.target, "_blank");
    assert.match(l.caption, /제공받습니다/);
  }
});

test("제휴 링크 유무와 배지 불변식", () => {
  assert.equal(hasAffiliateInvariant(2, true), true);
  assert.equal(hasAffiliateInvariant(0, false), true);
  assert.equal(hasAffiliateInvariant(1, false), false);
});
