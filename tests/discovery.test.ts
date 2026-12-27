import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  GENERIC_USIM_LINK,
  MELBOURNE_STAY_LINK,
  POPULAR_CITY_FLIGHT_LINKS,
  POPULAR_CITY_STAY_LINKS,
  POPULAR_DESTINATIONS,
  STAY_ENTRIES,
  TOUR_ENTRIES,
  discoveryLinks,
  normalizeDestination,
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

test("인기 도시: 숙소 전체 검색·유형 카드(같은 도시 숙소 검색으로 안내)·항공권·유심이 연결된다", () => {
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
  assert.deepEqual(Object.keys(POPULAR_CITY_FLIGHT_LINKS).sort(), [...POPULAR_DESTINATIONS].sort());
  for (const url of Object.values(POPULAR_CITY_FLIGHT_LINKS)) assert.match(url, /^https:\/\/3ha\.in\/r\/\d+$/);

  for (const dest of POPULAR_DESTINATIONS) {
    const stay = discoveryLinks(dest, STAY_ENTRIES, templates);
    assert.equal(stay[0].link?.url, POPULAR_CITY_STAY_LINKS[dest], `${dest} 숙소 전체`);
    // 유형별 카테고리: 호텔 검색으로 속이지 않고 같은 도시 숙소 전체 검색으로 보낸다
    for (const r of stay.slice(1)) {
      assert.equal(r.link?.url, POPULAR_CITY_STAY_LINKS[dest], `${dest} ${r.entry.title} → 도시 숙소 검색`);
      assert.match(r.link!.label, /숙소 전체 검색/);
      assert.doesNotMatch(r.link!.label, new RegExp(`${r.entry.keyword} 검색`));
      assert.ok(r.note && r.note.includes("숙소 유형"), `${dest} ${r.entry.title} 안내 문구`);
    }

    const tour = discoveryLinks(dest, TOUR_ENTRIES, templates);
    const byKey = Object.fromEntries(tour.map((r) => [r.entry.key, r]));
    assert.equal(byKey.flight.link?.url, POPULAR_CITY_FLIGHT_LINKS[dest], `${dest} 항공권`);
    assert.equal(byKey.usim.link?.url, GENERIC_USIM_LINK, `${dest} 유심`);
    assert.equal(byKey.usim.link?.label, "유심·eSIM 보기 (유심사)", "유심은 도시명을 붙이지 않는다");
    for (const key of ["tour", "ticket", "transport-pass", "car"]) {
      assert.equal(byKey[key].link, null, `${dest} ${key} 준비 중`);
    }
  }
});

test("도시 별칭·접미사 정규화: Osaka/오사카시/Tokyo 등이 같은 결과로 모인다", () => {
  assert.equal(normalizeDestination("Osaka"), "오사카");
  assert.equal(normalizeDestination("오사카시"), "오사카");
  assert.equal(normalizeDestination("오사카부"), "오사카");
  assert.equal(normalizeDestination("일본 오사카"), "오사카");
  assert.equal(normalizeDestination("Osaka, Japan"), "오사카");
  assert.equal(normalizeDestination("Tokyo"), "도쿄");
  assert.equal(normalizeDestination("동경"), "도쿄");
  assert.equal(normalizeDestination("New York City"), "뉴욕");
  assert.equal(normalizeDestination("nyc"), "뉴욕");
  assert.equal(normalizeDestination("Melbourne"), "멜버른");
  assert.equal(normalizeDestination("Da Nang"), "다낭");
  assert.equal(normalizeDestination("교토"), "교토");
  assert.equal(normalizeDestination("  "), "");

  for (const alias of ["Osaka", "오사카시", "OSAKA"]) {
    assert.deepEqual(discoveryLinks(alias, STAY_ENTRIES, templates), discoveryLinks("오사카", STAY_ENTRIES, templates));
    assert.deepEqual(discoveryLinks(alias, TOUR_ENTRIES, templates), discoveryLinks("오사카", TOUR_ENTRIES, templates));
  }
  const osakaStay = discoveryLinks("Osaka", STAY_ENTRIES, templates);
  assert.equal(osakaStay[0].link?.url, POPULAR_CITY_STAY_LINKS["오사카"]);
});

test("링크 없는 도시는 숙소·투어 상품 링크 없이 준비 중 (공통 유심만)", () => {
  for (const r of discoveryLinks("교토", STAY_ENTRIES, templates)) assert.equal(r.link, null);
  const tour = discoveryLinks("교토", TOUR_ENTRIES, templates);
  const linked = tour.filter((r) => r.link);
  assert.deepEqual(linked.map((r) => r.entry.key), ["usim"]);
  assert.equal(linked[0].link?.url, GENERIC_USIM_LINK);
});

test("멜버른 입력 시 상품이 아닌 카테고리 검색 링크만", () => {
  const stay = discoveryLinks("멜버른", STAY_ENTRIES, templates);
  assert.ok(stay.every((r) => r.link?.url === MELBOURNE_STAY_LINK));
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
