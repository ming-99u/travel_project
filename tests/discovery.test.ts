import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  POPULAR_CITY_STAY_LINKS,
  POPULAR_DESTINATIONS,
  STAY_ENTRIES,
  TOUR_ENTRIES,
  discoveryLinks,
  type DiscoveryTemplate,
} from "../lib/discovery";

const page = readFileSync(new URL("../app/page.tsx", import.meta.url), "utf8");
const panel = readFileSync(new URL("../components/DiscoveryPanel.tsx", import.meta.url), "utf8");

const templates: DiscoveryTemplate[] = [
  { category: "hotel", partner: "agoda", template: "", melbourneDefaultUrl: "https://3ha.in/r/1186497" },
  { category: "tour", partner: "myrealtrip", template: "", melbourneDefaultUrl: "https://3ha.in/r/1178553" },
  { category: "ticket", partner: "klook", template: "", melbourneDefaultUrl: "https://3ha.in/r/1178561" },
  { category: "usim", partner: "usimsa", template: "", melbourneDefaultUrl: "https://3ha.in/r/1178555" },
  { category: "car", partner: "kayak", template: "", melbourneDefaultUrl: "https://3ha.in/r/1186508" },
  { category: "flight", partner: "kayak", template: "", melbourneDefaultUrl: "https://3ha.in/r/1186509" },
];

test("홈 숙소·투어 탭: 멜버른 특정 숙소·상품이 없다 (일반 탐색)", () => {
  for (const name of ["보코", "리지스", "시티 스위트", "시 폼 빌라", "필립 아일랜드", "퍼핑 빌리", "포트 캠벨"]) {
    assert.doesNotMatch(page, new RegExp(name), `page.tsx에 ${name} 없음`);
    assert.doesNotMatch(panel, new RegExp(name), `DiscoveryPanel에 ${name} 없음`);
  }
  assert.doesNotMatch(page, /adminStayAffiliateLinks|adminTripAffiliateLinks/);
  assert.match(page, /<DiscoveryPanel kind="stay"/);
  assert.match(page, /<DiscoveryPanel kind="tour"/);
});

test("일반 탐색: 목적지 입력·인기 목적지·카테고리·준비 중·참고자료 분리", () => {
  assert.ok(POPULAR_DESTINATIONS.length >= 8);
  assert.ok(!POPULAR_DESTINATIONS.includes("멜버른" as never));
  assert.deepEqual(STAY_ENTRIES.map((e) => e.title), ["숙소 전체 검색", "호텔", "민박·게스트하우스", "리조트", "아파트·레지던스"]);
  assert.deepEqual(TOUR_ENTRIES.map((e) => e.title), ["투어·액티비티", "입장권·티켓", "교통패스", "유심·eSIM", "렌터카", "항공권"]);
  assert.match(panel, /준비 중/);
  assert.match(panel, /참고자료 \(제휴 링크 아님\)/);
  assert.match(panel, /AffiliateBadge/);
});

test("인기 도시 숙소 전체 검색은 세시간전 제휴 링크, 키워드 카테고리는 준비 중", () => {
  assert.deepEqual(POPULAR_CITY_STAY_LINKS, {
    "오사카": "https://3ha.in/r/1187836",
    "도쿄": "https://3ha.in/r/1187844",
    "후쿠오카": "https://3ha.in/r/1187848",
    "타이베이": "https://3ha.in/r/1187856",
    "방콕": "https://3ha.in/r/1187857",
    "다낭": "https://3ha.in/r/1187861",
    "발리": "https://3ha.in/r/1187863",
    "파리": "https://3ha.in/r/1187864",
    "런던": "https://3ha.in/r/1187866",
    "뉴욕": "https://3ha.in/r/1187870",
  });
  for (const dest of POPULAR_DESTINATIONS) {
    const stay = discoveryLinks(dest, STAY_ENTRIES, templates);
    assert.equal(stay[0].link?.url, POPULAR_CITY_STAY_LINKS[dest], `${dest} 숙소 전체`);
    assert.ok(stay.slice(1).every((r) => r.link === null), `${dest} 키워드 카테고리 준비 중`);
    assert.ok(discoveryLinks(dest, TOUR_ENTRIES, templates).every((r) => r.link === null), `${dest} 투어 준비 중`);
  }
});

test("링크 없는 도시는 멜버른·인기 도시 링크를 붙이지 않고 준비 중", () => {
  for (const results of [discoveryLinks("교토", STAY_ENTRIES, templates), discoveryLinks("교토", TOUR_ENTRIES, templates)]) {
    assert.ok(results.every((r) => r.link === null));
  }
});

test("멜버른 입력 시에도 상품이 아닌 카테고리 검색 링크만", () => {
  const stay = discoveryLinks("멜버른", STAY_ENTRIES, templates);
  const ready = stay.filter((r) => r.link);
  assert.equal(ready.length, 1);
  assert.equal(ready[0].entry.key, "stay-all");
  const tour = discoveryLinks("멜버른", TOUR_ENTRIES, templates);
  assert.ok(tour.filter((r) => r.link).every((r) => !/필립|퍼핑/.test(r.link!.label)));
  assert.equal(tour.find((r) => r.entry.key === "transport-pass")!.link, null);
});

test("환경변수 템플릿 {city}가 있으면 어떤 도시든 검색어로 치환", () => {
  const withTemplate = templates.map((t) =>
    t.category === "hotel" ? { ...t, template: "https://3ha.in/search?q={city}" } : t,
  );
  const stay = discoveryLinks("오사카", STAY_ENTRIES, withTemplate);
  assert.ok(stay.every((r) => r.link));
  assert.match(stay[1].link!.url, /q=%EC%98%A4%EC%82%AC%EC%B9%B4%20%ED%98%B8%ED%85%94/);
});
