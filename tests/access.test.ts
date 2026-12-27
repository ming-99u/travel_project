import assert from "node:assert/strict";
import test from "node:test";
import {
  affiliateAllowed,
  canAccessPath,
  canViewTrip,
  GUEST,
  isAdminEmail,
  isPublicPath,
  loginUrlFor,
  requiresLogin,
  safeNextPath,
} from "../lib/access";
import { createSessionToken, verifySessionToken } from "../lib/server/auth";
import { operatorAffiliateLinksForTrip } from "../lib/monetization";

const user = { role: "user" as const, profileId: "u_me" };
const admin = { role: "admin" as const, profileId: "u_admin" };

test("게스트는 홈·관리자 공개·블로그·공유 링크를 볼 수 있다", () => {
  for (const p of ["/", "/blog", "/blog/melbourne-2027/day-1", "/s/abc123", "/au/melbourne/melbourne-2027-7n8d", "/login"]) {
    assert.equal(isPublicPath(p), true, p);
    assert.equal(canAccessPath(GUEST, p), true, p);
  }
});

test("게스트는 내 여행 관리 표면에 들어갈 수 없다", () => {
  for (const p of ["/app", "/app/trips/t_1", "/api/trips", "/api/trips/t_1/expenses", "/api/profile", "/api/import/preview"]) {
    assert.equal(requiresLogin(p), true, p);
    assert.equal(canAccessPath(GUEST, p), false, p);
    assert.equal(canAccessPath(user, p), true, p);
    assert.equal(canAccessPath(admin, p), true, p);
  }
});

test("관리자 공개 여행은 비로그인도, 일반 비공개 여행은 본인만 본다", () => {
  assert.equal(canViewTrip(GUEST, { ownerId: "u_admin", visibility: "public", isOperator: 1 }), true);
  assert.equal(canViewTrip(GUEST, { ownerId: "u_other", visibility: "private", isOperator: 0 }), false);
  assert.equal(canViewTrip(user, { ownerId: "u_me", visibility: "private" }), true);
  assert.equal(canViewTrip(GUEST, { ownerId: "u_other", visibility: "private", shareEnabled: true }), true);
});

test("제휴 링크는 관리자 공개 여행에만 붙고 사용자 블로그에는 붙지 않는다", () => {
  assert.equal(affiliateAllowed({ isOperator: 1, visibility: "public" }), true);
  assert.equal(affiliateAllowed({ isOperator: 0, visibility: "public" }), false);
  assert.equal(affiliateAllowed({ isOperator: 1, visibility: "private" }), false);
  assert.deepEqual(operatorAffiliateLinksForTrip("멜버른", { isOperatorTrip: false }), []);
  assert.deepEqual(operatorAffiliateLinksForTrip("멜버른"), []);
});

test("관리자 이메일 판정과 next 경로 안전성", () => {
  assert.equal(isAdminEmail("Admin@Example.com", "a@b.com, admin@example.com"), true);
  assert.equal(isAdminEmail("user@example.com", "admin@example.com"), false);
  assert.equal(isAdminEmail(null, "admin@example.com"), false);
  assert.equal(safeNextPath("/app/trips/t_1?tab=share"), "/app/trips/t_1?tab=share");
  assert.equal(safeNextPath("https://evil.example"), "/app");
  assert.equal(safeNextPath("//evil.example"), "/app");
  assert.equal(safeNextPath("/login?next=/app"), "/app");
  assert.equal(loginUrlFor("/app"), "/login?next=%2Fapp");
});

test("서명 세션 토큰은 검증·만료·위조를 구분한다", async () => {
  const secret = "test-secret-for-unit-test-only";
  const now = 1_800_000_000;
  const token = await createSessionToken(secret, "u_me", now);
  const payload = await verifySessionToken(secret, token, now + 60);
  assert.equal(payload?.uid, "u_me");
  assert.equal(await verifySessionToken(secret, token, now + 60 * 60 * 24 * 31), null); // 만료
  assert.equal(await verifySessionToken("other-secret", token, now), null); // 위조 키
  assert.equal(await verifySessionToken(secret, `${token}x`, now), null); // 서명 변조
  assert.equal(await verifySessionToken("", token, now), null);
});

import { adminTripAffiliateLinks, mergeAffiliateLinks } from "../lib/monetization";

test("관리자 예약 항목 제휴 링크는 기본 링크로, 관리자 여행에만 붙는다", () => {
  const name = "NEXT_PUBLIC_AFFILIATE_ITEM_MELBOURNE_STAY_URL";
  const prev = process.env[name];
  try {
    delete process.env[name];
    assert.deepEqual(adminTripAffiliateLinks({ isOperatorTrip: false }), []);
    assert.deepEqual(adminTripAffiliateLinks(), []);
    const defaults = adminTripAffiliateLinks({ isOperatorTrip: true });
    assert.equal(defaults.length, 11);
    assert.ok(defaults.every((l) => l.url.startsWith("https://3ha.in/r/")));
    // 환경변수가 있으면 기본 링크보다 우선한다
    process.env[name] = "https://example.com/stay";
    const links = adminTripAffiliateLinks({ isOperatorTrip: true });
    assert.equal(links.length, 11);
    assert.equal(links[0].url, "https://example.com/stay");
    assert.match(links[0].label, /멜버른 숙소/);
    // 예약번호·실명 같은 민감정보가 라벨에 없다
    assert.ok(links.every((l) => !/\d{5,}/.test(l.label)));
  } finally {
    if (prev === undefined) delete process.env[name];
    else process.env[name] = prev;
  }
});

test("제휴 링크 병합은 같은 URL을 한 번만 남긴다", () => {
  const merged = mergeAffiliateLinks(
    [{ label: "숙소", url: "https://example.com/a" }],
    [
      { label: "숙소 복사본", url: "https://example.com/a" },
      { label: "투어", url: "https://example.com/b" },
    ],
  );
  assert.deepEqual(merged.map((l) => l.label), ["숙소", "투어"]);
});
