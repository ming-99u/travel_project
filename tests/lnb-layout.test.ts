import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, statSync } from "node:fs";

const read = (rel: string) => readFileSync(new URL(`../${rel}`, import.meta.url), "utf8");
const css = read("app/globals.css");
const page = read("app/page.tsx");

test("데스크톱 홈 LNB: 960px 이상 2열 규칙이 살아있고 1열 규칙은 모바일 미디어 안에만 있다", () => {
  // 데스크톱 2열 규칙 (LNB + 본문)
  assert.match(css, /@media \(min-width: 960px\) \{[^@]*?\.home-layout \{ grid-template-columns: 16\.5rem minmax\(0, 1fr\);/s);
  // 모바일 1열 규칙은 max-width: 959px 미디어 안에만
  assert.match(css, /@media \(max-width: 959px\) \{\s*\.home-layout \{ grid-template-columns: minmax\(0, 1fr\); \}\s*\}/);
  // 줄 앞에서 시작하는 무조건(미디어 밖) 1열 규칙이 있으면 데스크톱 2열을 덮어써 회귀한다
  assert.doesNotMatch(css, /\n\.home-layout \{ grid-template-columns: minmax\(0, 1fr\); \}/);
});

test("홈 <h1>은 1개(히어로)만, 탭 패널 제목은 h2", () => {
  assert.equal((page.match(/<h1\b/g) ?? []).length, 1);
  assert.match(page, /<h1 id="home-title">/);
  assert.doesNotMatch(page, /<h1>공유한 여행<\/h1>|<h1>내 여행<\/h1>/);
  assert.match(page, /<h2>공유한 여행<\/h2>/);
  assert.match(page, /<h2>내 여행<\/h2>/);
  const panel = read("components/DiscoveryPanel.tsx");
  assert.match(panel, /<h2>\{copy\.title\}<\/h2>/);
  assert.doesNotMatch(panel, /<h1\b/);
});

test("홈 공유 여행 카드: 빈 베이지 박스 대신 정적 대표 커버(og-default.png)로 채운다", () => {
  assert.match(read("components/SharedTripCards.tsx"), /home-trip-visual-cover/);
  assert.match(page, /src: "\/home-trip-cover\.png"/);
  assert.match(css, /\.home-trip-visual-cover img \{[^}]*object-fit: cover/s);
  for (const rel of ["../public/og-default.png", "../public/home-trip-cover.png"]) {
    assert.ok(existsSync(new URL(rel, import.meta.url)), rel);
    assert.ok(statSync(new URL(rel, import.meta.url)).size > 20_000, `${rel} 비어 있지 않다`);
  }
});

test("모바일 푸터 링크 터치 영역 44px", () => {
  assert.match(css, /\.home-footer nav a \{[^}]*min-height: 44px/s);
  assert.match(page, /href="\/privacy" className="inline-flex min-h-11 items-center underline"/);
  assert.match(page, /href="\/terms" className="inline-flex min-h-11 items-center underline"/);
});

test("일차 페이지 제휴 고지는 1회만 (배지 하나, 인라인 중복 고지 끔)", () => {
  const day = read("app/[country]/[city]/[slug]/day/[n]/page.tsx");
  assert.equal((day.match(/<AffiliateBadge/g) ?? []).length, 1);
  assert.match(day, /<AffiliateInline\s+showDisclosure=\{false\}/);
});

test("OG 이미지: 레이아웃·허브·일차가 기본 대표 이미지를 openGraph와 twitter에 넣는다", () => {
  const og = read("lib/og.ts");
  assert.match(og, /"\/og-default\.png"/);
  const layout = read("app/layout.tsx");
  assert.match(layout, /openGraph: \{[\s\S]*?images: \[DEFAULT_OG_IMAGE\]/);
  assert.match(layout, /twitter: \{[\s\S]*?card: "summary_large_image"[\s\S]*?images: \[DEFAULT_OG_IMAGE_PATH\]/);
  for (const rel of ["app/[country]/[city]/[slug]/page.tsx", "app/[country]/[city]/[slug]/day/[n]/page.tsx"]) {
    const src = read(rel);
    assert.match(src, /images: \[DEFAULT_OG_IMAGE\]/, `${rel} openGraph images`);
    assert.match(src, /images: \[DEFAULT_OG_IMAGE_PATH\]/, `${rel} twitter images`);
  }
});

test("/blog: 빈 화면 대신 샘플 여행기(허브+일차)를 공개 글과 함께 보여준다", () => {
  const blog = read("app/blog/page.tsx");
  assert.doesNotMatch(blog, /아직 공개된 글이 없어요/);
  assert.match(blog, /buildHub\(getDemoTrip\(\)\)/);
  assert.match(blog, /hub\.basePath/);
  assert.match(blog, /d\.href/);
  assert.match(blog, /MELBOURNE_DAY_NARRATIVES/);
  assert.match(blog, /listRecentPublished/);
});

test("sitemap·llms.txt: 요청 시 D1 공개 글까지 동적으로 포함한다", () => {
  const sitemap = read("app/sitemap.ts");
  assert.match(sitemap, /export const dynamic = "force-dynamic"/);
  assert.match(sitemap, /listRecentPublished/);
  assert.match(sitemap, /\/blog\/\$\{encodeURIComponent\(tripSlug\)\}/);
  const llms = read("app/llms.txt/route.ts");
  assert.match(llms, /export const dynamic = "force-dynamic"/);
  assert.match(llms, /listRecentPublished/);
  assert.match(llms, /export async function GET/);
});
