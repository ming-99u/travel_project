import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const css = readFileSync(new URL("../app/globals.css", import.meta.url), "utf8");
const page = readFileSync(new URL("../app/page.tsx", import.meta.url), "utf8");

test("재디자인: 크림+명조+코랄 기본값을 걷어냈다", () => {
  assert.doesNotMatch(css, /--paper: #faf9f7/);
  assert.doesNotMatch(css, /--coral: #e46a4f/);
  assert.doesNotMatch(css, /--font-serif: "Noto Serif KR"/);
  assert.match(css, /--route: #1648c9/);
});

test("재디자인: 벤토 그리드와 eyebrow, 화살표 장식이 없다", () => {
  assert.doesNotMatch(page, /home-bento/);
  assert.doesNotMatch(page, /home-eyebrow/);
  assert.match(page, /home-feature-list/);
});

test("재디자인: 날짜 번호는 정차점 원으로 한 번만 나온다", () => {
  assert.match(page, /home-day-no" aria-label=/);
  assert.match(css, /\.home-day-no \{[^}]*border: 2px solid var\(--route\)/s);
});
