import test from "node:test";
import assert from "node:assert/strict";
import { createNominatimProvider, classifyPlace, normalizeQuery, pickProvider, rankAndMerge, searchMulti, translateQuery } from "../lib/geo";

function fakeFetch(payload: unknown, ok = true) {
  const calls: { url: string; init?: RequestInit }[] = [];
  const fn = (async (url: string | URL | Request, init?: RequestInit) => {
    calls.push({ url: String(url), init });
    return {
      ok,
      status: ok ? 200 : 503,
      json: async () => payload,
    } as unknown as Response;
  }) as unknown as typeof fetch;
  return { fn, calls };
}

/** URL 별로 다른 응답을 주는 가짜 fetch (멀티 프로바이더 검증용) */
function routedFetch(routes: { photon?: unknown[]; nominatim?: unknown[]; openMeteo?: unknown[]; fail?: string[] }) {
  const calls: string[] = [];
  const fn = (async (url: string | URL | Request) => {
    const u = String(url);
    calls.push(u);
    const failing = routes.fail ?? [];
    if (u.includes("photon.komoot.io") && !failing.includes("photon")) {
      return { ok: true, status: 200, json: async () => ({ features: routes.photon ?? [] }) } as unknown as Response;
    }
    if (u.includes("nominatim.openstreetmap.org") && !failing.includes("nominatim")) {
      return { ok: true, status: 200, json: async () => routes.nominatim ?? [] } as unknown as Response;
    }
    if (u.includes("geocoding-api.open-meteo.com") && !failing.includes("openmeteo")) {
      return { ok: true, status: 200, json: async () => ({ results: routes.openMeteo ?? [] }) } as unknown as Response;
    }
    return { ok: false, status: 503, json: async () => ({}) } as unknown as Response;
  }) as unknown as typeof fetch;
  return { fn, calls };
}

test("Nominatim 검색: 결과를 GeoPlace 로 정규화하고 한국어 헤더·User-Agent 를 보낸다", async () => {
  const { fn, calls } = fakeFetch([
    { place_id: 101, lat: "-37.8226", lon: "144.9644", name: "Melbourne Skydeck", display_name: "Melbourne Skydeck, 7 Riverside Quay, Southbank VIC", type: "attraction" },
    { place_id: 102, lat: "not-a-number", lon: "1", name: "broken" },
  ]);
  const p = createNominatimProvider(fn);
  const res = await p.search("skydeck", { near: { lat: -37.81, lng: 144.96 }, limit: 5 });
  assert.equal(res.length, 1);
  assert.equal(res[0].id, "osm:101");
  assert.equal(res[0].name, "Melbourne Skydeck");
  assert.equal(res[0].lat, -37.8226);
  assert.equal(res[0].lng, 144.9644);
  assert.equal(res[0].source, "osm");
  const url = calls[0].url;
  assert.match(url, /nominatim\.openstreetmap\.org\/search\?/);
  assert.match(url, /limit=5/);
  assert.match(url, /namedetails=1/);
  assert.match(url, /viewbox=/);
  const headers = calls[0].init!.headers as Record<string, string>;
  assert.match(headers["Accept-Language"], /ko/);
  assert.match(headers["User-Agent"], /TravelMoa/);
});

test("Nominatim 역지오코딩: display_name 대신 name 이 있으면 name 사용", async () => {
  const { fn } = fakeFetch({ place_id: 7, lat: "-37.8", lon: "144.9", name: "Flinders Street Station", display_name: "Flinders Street Station, Melbourne", type: "station" });
  const p = createNominatimProvider(fn);
  const place = await p.reverse(-37.8, 144.9);
  assert.equal(place?.name, "Flinders Street Station");
  assert.equal(place?.address, "Flinders Street Station, Melbourne");
});

test("업스트림 오류면 throw 되어 라우트가 502 로 응답한다", async () => {
  const { fn } = fakeFetch({}, false);
  const p = createNominatimProvider(fn);
  await assert.rejects(() => p.search("melbourne"));
});

test("pickProvider: GOOGLE_MAPS_API_KEY 가 없으면 무료 OSM, 있으면 Google 어댑터", () => {
  assert.equal(pickProvider({}).name, "osm");
  assert.equal(pickProvider({ GOOGLE_MAPS_API_KEY: "test-key" }).name, "google");
  assert.equal(normalizeQuery("  Melbourne   Skydeck "), "melbourne skydeck");
});

test("한글 별칭 번역: 인기 여행지·랜드마크 한글 검색어를 영문 지명으로 바꾼다", () => {
  assert.deepEqual(translateQuery("멜버른 스카이덱"), { text: "Melbourne Skydeck", changed: true });
  assert.equal(translateQuery("십이사도").text, "The Twelve Apostles Victoria");
  assert.equal(translateQuery("시드니 오페라하우스").text, "Sydney Opera House");
  assert.equal(translateQuery("에펠탑").text, "Eiffel Tower");
  assert.equal(translateQuery("로마 콜로세움").text, "Colosseum Rome");
  assert.equal(translateQuery("도쿄타워").text, "Tokyo Tower");
  assert.equal(translateQuery("제주 협재해변").text, "Hyeopjae Beach");
  assert.equal(translateQuery("퍼핑빌리").text, "Puffing Billy Railway");
  // 번역 사전에 없는 국내 지명·영문 검색어는 원문 유지
  assert.deepEqual(translateQuery("성수동"), { text: "성수동", changed: false });
  assert.deepEqual(translateQuery("Melbourne Skydeck"), { text: "Melbourne Skydeck", changed: false });
  // 일부만 번역되면(한글 잔여) 원문 유지
  assert.deepEqual(translateQuery("멜버른 맛집"), { text: "멜버른 맛집", changed: false });
});

test("멀티 검색: 세 프로바이더의 같은 장소를 하나로 합치고 한국어 이름을 대표로 고른다", async () => {
  const { fn, calls } = routedFetch({
    photon: [
      {
        geometry: { coordinates: [144.9632, -37.8142] },
        properties: { osm_type: "R", osm_id: 1, osm_key: "place", osm_value: "city", name: "Melbourne", city: "Melbourne", state: "Victoria", country: "Australia" },
      },
    ],
    nominatim: [
      { place_id: 11, lat: "-37.8142454", lon: "144.9631732", name: "Melbourne", display_name: "멜버른, 빅토리아, 오스트레일리아", type: "city", class: "place", importance: 0.76, namedetails: { "name:ko": "멜버른", "name:en": "Melbourne" } },
    ],
    openMeteo: [{ id: 5, name: "멜버른", latitude: -37.814, longitude: 144.96332, country: "오스트레일리아", admin1: "빅토리아", feature_code: "PPLA" }],
  });
  const res = await searchMulti("멜버른", { limit: 5 }, fn);
  assert.equal(res.provider, "multi");
  assert.equal(res.results.length, 1);
  assert.equal(res.results[0].name, "멜버른");
  assert.match(res.results[0].address, /멜버른/);
  // 한글 검색어 → Photon 은 원문(기본 언어), Nominatim 은 번역문(Melbourne)으로 호출
  assert.ok(calls.some((u) => u.includes("photon.komoot.io") && u.includes("q=%EB%A9%9C%EB%B2%84%EB%A5%B8")));
  assert.ok(calls.some((u) => u.includes("nominatim.openstreetmap.org") && u.includes("q=Melbourne")));
});

test("멀티 검색: 한글 검색에서 버스정류장보다 동네·도시(서울 성수동)를 위로 올린다", async () => {
  const { fn } = routedFetch({
    photon: [
      { geometry: { coordinates: [126.4127, 33.4808] }, properties: { osm_id: 90, osm_type: "N", osm_key: "highway", osm_value: "bus_stop", name: "성수동", city: "제주시", country: "대한민국" } },
      { geometry: { coordinates: [127.0374, 37.5435] }, properties: { osm_id: 91, osm_type: "N", osm_key: "place", osm_value: "quarter", name: "성수동1가", city: "서울특별시", country: "대한민국" } },
    ],
    nominatim: [
      { place_id: 12, lat: "33.48079", lon: "126.41274", name: "성수동", display_name: "성수동, 하귀동남2길, 하귀1리, 애월읍, 제주시, 제주특별자치도, 대한민국", type: "bus_stop", class: "highway", importance: 0 },
    ],
    openMeteo: [{ id: 7, name: "성수동", latitude: 37.537, longitude: 127.0552, country: "대한민국", admin1: "서울특별시", feature_code: "PPL" }],
  });
  const res = await searchMulti("성수동", { limit: 5 }, fn);
  assert.ok(res.results.length >= 2);
  assert.match(res.results[0].address, /서울/);
  assert.ok(res.results.findIndex((r) => /서울/.test(r.address)) < res.results.findIndex((r) => /제주/.test(r.address)));
});

test("멀티 검색: 번역 별칭으로 부르면 해외 명소가 1위로 올라온다", async () => {
  const { fn, calls } = routedFetch({
    photon: [],
    nominatim: [
      { place_id: 21, lat: "-38.6602846", lon: "143.0933579", name: "The Twelve Apostles", display_name: "The Twelve Apostles, Great Ocean Road, Princetown, 빅토리아, 3269, 오스트레일리아", type: "attraction", class: "tourism", importance: 0.339 },
    ],
  });
  const res = await searchMulti("십이사도", { limit: 5 }, fn);
  assert.equal(res.results[0].name, "The Twelve Apostles");
  assert.match(res.results[0].address, /빅토리아/);
  assert.ok(calls.some((u) => u.includes("nominatim.openstreetmap.org") && u.includes("Twelve") && u.includes("Apostles")));
});

test("멀티 검색: 한 프로바이더가 실패해도 나머지 결과를 돌려주고, 모두 실패하면 빈 목록", async () => {
  const partial = routedFetch({
    photon: [],
    nominatim: [{ place_id: 31, lat: "37.5797540", lon: "126.9766818", name: "경복궁", display_name: "경복궁, 종로구, 서울특별시, 대한민국", type: "castle", class: "historic", importance: 0.495 }],
    openMeteo: [],
    fail: ["photon", "openmeteo"],
  });
  const ok = await searchMulti("경복궁", { limit: 5 }, partial.fn);
  assert.equal(ok.results.length, 1);
  assert.equal(ok.results[0].name, "경복궁");

  const down = routedFetch({ fail: ["photon", "nominatim", "openmeteo"] });
  const empty = await searchMulti("경복궁", { limit: 5 }, down.fn);
  assert.deepEqual(empty.results, []);
});

test("rankAndMerge: 점수 낮은 동명 잡음은 좋은 결과가 충분할 때 잘라 낸다", () => {
  const ranked = rankAndMerge(
    [
      { id: "a", name: "도쿄 타워", address: "도쿄도, 일본", lat: 35.65845, lng: 139.74554, source: "osm", category: "tower", provider: "nominatim", kind: "tower", importance: 0.54 },
      { id: "b", name: "Midtown Tower", address: "Tokyo, Japan", lat: 35.66612, lng: 139.73128, source: "osm", category: "office", provider: "photon", kind: "office", osmKey: "office" },
      { id: "c", name: "Tokyo Opera City Tower", address: "Tokyo, Japan", lat: 35.68289, lng: 139.68689, source: "osm", category: "yes", provider: "photon", kind: "yes", osmKey: "building" },
    ],
    "도쿄타워",
  );
  assert.equal(ranked[0].name, "도쿄 타워");
  assert.ok(!ranked.some((r) => r.name === "Midtown Tower"));
});

test("classifyPlace: 장소 종류를 한글 카테고리 배지로 바꾼다 (숙소·식당·관광·카페·쇼핑·교통 등)", () => {
  const label = (category?: string, osmKey?: string) => classifyPlace({ category, osmKey }).label;
  assert.equal(label("hotel"), "숙소");
  assert.equal(label("guest_house"), "숙소");
  assert.equal(label("restaurant"), "식당");
  assert.equal(label("fast_food"), "식당");
  assert.equal(label("cafe"), "카페");
  assert.equal(label("attraction"), "관광");
  assert.equal(label("castle"), "관광");
  assert.equal(label("viewpoint"), "전망대");
  assert.equal(label("museum"), "박물관");
  assert.equal(label("place_of_worship"), "성당·사원");
  assert.equal(label("theme_park"), "테마파크");
  assert.equal(label("beach"), "해변");
  assert.equal(label("park"), "공원");
  assert.equal(label("peak"), "자연");
  assert.equal(label("marketplace"), "시장");
  assert.equal(label("mall"), "쇼핑");
  assert.equal(label("department_store"), "쇼핑");
  assert.equal(label("station"), "교통");
  assert.equal(label("bus_stop"), "교통");
  assert.equal(label("airport"), "공항");
  assert.equal(label("city"), "도시");
  assert.equal(label("suburb"), "동네");
  assert.equal(label("PPLA"), "도시");
  assert.equal(label("AIRP"), "공항");
  assert.equal(label("BCH"), "해변");
  // osm_value 가 낯설어도 osm_key 로 보정
  assert.equal(label("something_custom", "tourism"), "관광");
  assert.equal(label("something_custom", "shop"), "쇼핑");
  assert.equal(label(""), "장소");
  assert.equal(label(undefined, undefined), "장소");
  assert.equal(classifyPlace({ category: "restaurant" }).key, "food");
});
