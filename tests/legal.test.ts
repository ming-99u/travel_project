import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { canAccessPath, GUEST, isPublicPath } from "../lib/access";

const read = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");
const privacy = read("../app/privacy/page.tsx");
const terms = read("../app/terms/page.tsx");
const legalShell = read("../components/LegalPage.tsx");
const home = read("../app/page.tsx");
const login = read("../app/login/page.tsx");
const sitemap = read("../app/sitemap.ts");

test("정책 문서: 로그인 없이 볼 수 있는 공개 경로다", () => {
  for (const p of ["/privacy", "/terms"]) {
    assert.equal(isPublicPath(p), true, p);
    assert.equal(canAccessPath(GUEST, p), true, p);
  }
});

test("개인정보처리방침: 수집 항목·제3자·권리·시행일을 담는다", () => {
  assert.match(privacy, /개인정보처리방침/);
  assert.match(privacy, /Google 로그인 정보/);
  assert.match(privacy, /이메일 주소, 이름, 프로필 사진/);
  assert.match(privacy, /Cloudflare/);
  assert.match(privacy, /Google AdSense/);
  assert.match(privacy, /세시간전 제휴 링크/);
  assert.match(privacy, /일반 이용자의 여행 블로그에는 붙이지 않습니다/);
  assert.match(privacy, /열람, 정정, 삭제, 처리 정지/);
  assert.match(legalShell, /2026년 12월 27일/);
  assert.match(legalShell, /LEGAL_CONTACT_EMAIL = "[^"]+@[^"]+"/);
});

test("이용약관: 계정·콘텐츠·제휴 고지·책임 범위를 담는다", () => {
  assert.match(terms, /이용약관/);
  assert.match(terms, /Google 계정/);
  assert.match(terms, /이용자 콘텐츠/);
  assert.match(terms, /수수료를 받을 수 있습니다/);
  assert.match(terms, /일반 이용자의 여행 블로그에는/);
  assert.match(terms, /책임의 범위/);
});

test("홈 푸터와 로그인 페이지에서 두 문서로 링크한다", () => {
  for (const page of [home, login]) {
    assert.match(page, /href="\/privacy"/);
    assert.match(page, /href="\/terms"/);
  }
});

test("사이트맵에 정책 문서를 포함한다", () => {
  assert.match(sitemap, /\/privacy/);
  assert.match(sitemap, /\/terms/);
});
