import test from "node:test";
import assert from "node:assert/strict";
import {
  buildMediaUrl,
  coverKeyFromUrl,
  extForMime,
  isAllowedCoverUrl,
  isSafeMediaKey,
  makeCoverKey,
  mimeForExt,
  publicCoverUrl,
  sniffImageMime,
} from "../lib/media";
import { normalizePostFields } from "../lib/posts";

function bytes(...head: number[]): Uint8Array {
  const b = new Uint8Array(16);
  head.forEach((v, i) => (b[i] = v));
  return b;
}

test("sniffImageMime: 매직바이트로 WebP·PNG·JPEG 를 판별하고 나머지는 null", () => {
  assert.equal(sniffImageMime(bytes(0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50)), "image/webp");
  assert.equal(sniffImageMime(bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)), "image/png");
  assert.equal(sniffImageMime(bytes(0xff, 0xd8, 0xff, 0xe0)), "image/jpeg");
  assert.equal(sniffImageMime(bytes(0x3c, 0x73, 0x76, 0x67)), null); // <svg
  assert.equal(sniffImageMime(bytes(0x25, 0x50, 0x44, 0x46)), null); // %PDF
  assert.equal(sniffImageMime(bytes(0x52, 0x49, 0x46, 0x46)), null); // RIFF but not WEBP
  assert.equal(sniffImageMime(null), null);
  assert.equal(sniffImageMime(new Uint8Array(3)), null);
});

test("makeCoverKey: 여행·글 폴더와 무작위 이름으로 키를 만든다", () => {
  const key = makeCoverKey("tr_abc123", "po_def456", "image/webp", "a1b2c3d4e5f6");
  assert.equal(key, "covers/tr_abc123/po_def456/a1b2c3d4e5f6.webp");
  assert.ok(isSafeMediaKey(key));
  assert.equal(extForMime("image/jpeg"), "jpg");
  assert.equal(mimeForExt("webp"), "image/webp");
  assert.equal(mimeForExt("exe"), null);
  assert.throws(() => makeCoverKey("tr_1", "po_1", "image/webp", "ab"));
});

test("isSafeMediaKey: 커버 폴더만 허용하고 경로 탈출·다른 확장자·짧은 이름을 막는다", () => {
  assert.ok(isSafeMediaKey("covers/tr_1/po_1/0123456789abcdef.webp"));
  assert.ok(isSafeMediaKey("covers/tr_1/po_1/0123abcd.png"));
  assert.ok(!isSafeMediaKey("../covers/tr_1/po_1/0123456789abcdef.webp"));
  assert.ok(!isSafeMediaKey("covers/tr_1/../po_1/0123456789abcdef.webp"));
  assert.ok(!isSafeMediaKey("covers/tr_1/po_1/0123456789abcdef.svg"));
  assert.ok(!isSafeMediaKey("covers/tr_1/po_1/abc.webp"));
  assert.ok(!isSafeMediaKey("other/tr_1/po_1/0123456789abcdef.webp"));
  assert.ok(!isSafeMediaKey("/covers/tr_1/po_1/0123456789abcdef.webp"));
  assert.ok(!isSafeMediaKey(""));
});

test("coverKeyFromUrl·buildMediaUrl·publicCoverUrl: 내부 /media/ 주소만 되돌리고 절대 주소로 바꾼다", () => {
  const key = "covers/tr_1/po_1/0123456789abcdef.webp";
  const url = buildMediaUrl(key);
  assert.equal(url, "/media/" + key);
  assert.equal(coverKeyFromUrl(url), key);
  assert.equal(coverKeyFromUrl("https://evil.example/x.webp"), null);
  assert.equal(coverKeyFromUrl("/media/../secret"), null);
  assert.equal(publicCoverUrl(url, "https://travel.mmiinngg.com/"), "https://travel.mmiinngg.com/media/" + key);
  assert.equal(publicCoverUrl("https://cdn.example/a.jpg", "https://travel.mmiinngg.com"), "https://cdn.example/a.jpg");
  assert.equal(publicCoverUrl("/media/covers/bad.svg", "https://travel.mmiinngg.com"), null);
  assert.equal(publicCoverUrl(null, "https://travel.mmiinngg.com"), null);
});

test("글 coverUrl 검증: 우리 R2 커버 경로와 http(s)만 허용", () => {
  assert.ok(isAllowedCoverUrl("/media/covers/tr_1/po_1/0123456789abcdef.webp"));
  assert.ok(isAllowedCoverUrl("https://example.com/cover.jpg"));
  assert.ok(!isAllowedCoverUrl("javascript:alert(1)"));
  assert.ok(!isAllowedCoverUrl("/media/covers/tr_1/po_1/../x.webp"));
  assert.ok(!isAllowedCoverUrl("data:image/png;base64,AAAA"));
  const ok = normalizePostFields({ title: "x", coverUrl: "/media/covers/tr_1/po_1/0123456789abcdef.webp" });
  assert.ok(ok.ok);
  if (ok.ok) assert.equal(ok.value.coverUrl, "/media/covers/tr_1/po_1/0123456789abcdef.webp");
  const bad = normalizePostFields({ title: "x", coverUrl: "/media/secret.txt" });
  assert.ok(bad.ok);
  if (bad.ok) assert.equal(bad.value.coverUrl, null);
});
