import test from "node:test";
import assert from "node:assert/strict";
import { createNominatimProvider, normalizeQuery, pickProvider } from "../lib/geo";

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
  assert.match(url, /viewbox=/);
  const headers = calls[0].init!.headers as Record<string, string>;
  assert.match(headers["Accept-Language"], /ko/);
  assert.match(headers["User-Agent"], /TripMoa/);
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
