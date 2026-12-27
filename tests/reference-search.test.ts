import test from "node:test";
import assert from "node:assert/strict";
import { referenceLinks } from "../lib/reference-search";

test("장소 이름으로 블로그 후기·맛집·일정·지도 검색 링크를 만든다", () => {
  const links = referenceLinks("에펠탑", "파리");
  assert.equal(links.length, 5);
  const byId = Object.fromEntries(links.map((l) => [l.id, l.url]));
  assert.match(byId["naver-blog"], /^https:\/\/search\.naver\.com\/search\.naver\?where=blog&query=/);
  assert.match(decodeURIComponent(byId["naver-blog"]), /파리 에펠탑 여행 후기/);
  assert.match(decodeURIComponent(byId["naver-food"]), /파리 에펠탑 맛집/);
  assert.match(decodeURIComponent(byId["naver-plan"]), /여행 일정 코스/);
  assert.match(byId["google-maps"], /^https:\/\/www\.google\.com\/maps\/search\/\?api=1&query=/);
  assert.match(byId["google-web"], /^https:\/\/www\.google\.com\/search\?q=/);
});

test("맥락이 이름에 이미 있으면 중복하지 않고, 빈 이름은 빈 배열", () => {
  const links = referenceLinks("파리 에펠탑", "파리");
  assert.doesNotMatch(decodeURIComponent(links[0].url), /파리 파리/);
  assert.deepEqual(referenceLinks(""), []);
  assert.deepEqual(referenceLinks(null), []);
  assert.deepEqual(referenceLinks("   "), []);
});
