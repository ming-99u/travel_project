import test from "node:test";
import assert from "node:assert/strict";
import { normalizePostFields, slugify, uniqueSlug } from "../lib/posts";

test("slugify: 한글·영문·숫자를 URL 주소로", () => {
  assert.equal(slugify("멜버른 7박 8일!"), "멜버른-7박-8일");
  assert.equal(slugify("  Great Ocean Road  "), "great-ocean-road");
  assert.equal(slugify("!!!"), "trip");
  assert.equal(slugify("!!!", "post"), "post");
});

test("uniqueSlug: 겹치면 -2, -3 …", () => {
  const taken = new Set(["day-1", "day-1-2"]);
  assert.equal(uniqueSlug("new-post", (c) => taken.has(c)), "new-post");
  assert.equal(uniqueSlug("day-1", (c) => taken.has(c)), "day-1-3");
});

test("normalizePostFields: 생성 시 제목 필수, 부분 수정은 넘어온 필드만 정리", () => {
  const bad = normalizePostFields({ title: "  " });
  assert.equal(bad.ok, false);
  const full = normalizePostFields({ title: "첫 글", slug: "첫 글!", excerpt: "요약", bodyMd: "# 본문", dayNo: "2", tags: "멜버른", status: "published", affiliateDisclosure: 1 });
  assert.ok(full.ok);
  if (full.ok) {
    assert.equal(full.value.slug, "첫-글");
    assert.equal(full.value.dayNo, 2);
    assert.equal(full.value.status, "published");
    assert.equal(full.value.affiliateDisclosure, true);
  }
  const partial = normalizePostFields({ status: "draft" }, true);
  assert.ok(partial.ok);
  if (partial.ok) {
    assert.deepEqual(partial.value, { status: "draft" });
  }
  const invalid = normalizePostFields({ title: "x", status: "weird" });
  assert.equal(invalid.ok, false);
  const cover = normalizePostFields({ title: "x", coverUrl: "javascript:alert(1)" });
  assert.ok(cover.ok);
  if (cover.ok) assert.equal(cover.value.coverUrl, null);
});
