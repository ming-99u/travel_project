import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dateRange } from "../lib/format";

const css = readFileSync(new URL("../app/globals.css", import.meta.url), "utf8");
const tabs = readFileSync(new URL("../components/HomeTabs.tsx", import.meta.url), "utf8");

test("기간 표기: 같은 달은 한 줄로 짧게", () => {
  assert.equal(dateRange("2027-02-19", "2027-02-26"), "2027.02.19(금)–26(금)");
});

test("기간 표기: 같은 해 다른 달, 다른 해", () => {
  assert.equal(dateRange("2027-02-19", "2027-03-02"), "2027.02.19(금)–03.02(화)");
  assert.equal(dateRange("2026-12-30", "2027-01-02"), "2026.12.30(수)–2027.01.02(토)");
  assert.equal(dateRange("2027-02-19", "2027-02-19"), "2027.02.19(금)");
});

test("LNB: 라벨·힌트가 세로로 묶이고 한 줄로 표시된다", () => {
  assert.match(tabs, /home-tab-text/);
  assert.match(css, /\.home-layout \{ grid-template-columns: 16\.5rem/);
  assert.match(css, /\.home-tab-label \{[^}]*white-space: nowrap/s);
  assert.match(css, /\.home-tab-hint \{[^}]*white-space: nowrap/s);
  assert.match(css, /\.home-trip-period \{ white-space: nowrap; \}/);
});
