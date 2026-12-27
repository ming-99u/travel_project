import test from "node:test";
import assert from "node:assert/strict";
import { getDemoTrip } from "../lib/data/trip";
import { buildInfographicModel } from "../lib/infographic/model";
import { PRESETS, PRESET_ORDER } from "../lib/infographic/templates";

test("세로형(portrait) 프리셋은 모바일 공유용 3:4 크기다", () => {
  assert.ok(PRESET_ORDER.includes("portrait"));
  const model = buildInfographicModel(getDemoTrip(), { preset: "portrait" });
  assert.equal(model.preset, "portrait");
  assert.equal(model.width, PRESETS.portrait.w);
  assert.equal(model.height, PRESETS.portrait.h);
  assert.ok(model.height > model.width, "세로가 가로보다 길어야 한다");
  assert.equal(model.compact, false);
});

test("항공 카드·함께 기간 바·사진 옵션이 모델에 반영된다", () => {
  const off = buildInfographicModel(getDemoTrip(), {
    showFlightCards: false,
    showPartyBar: false,
    showPhotos: false,
  });
  assert.equal(off.showFlightCards, false);
  assert.equal(off.showPartyBar, false);
  assert.equal(off.showPhotos, false);

  const on = buildInfographicModel(getDemoTrip(), {});
  assert.equal(on.showFlightCards, true);
  assert.equal(on.showPartyBar, true);
  assert.equal(on.showPhotos, true);
});

import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import InfographicSvg from "../components/InfographicSvg";

test("세로형 SVG가 1500×2000 viewBox로 렌더된다", () => {
  const model = buildInfographicModel(getDemoTrip(), { preset: "portrait" });
  const svg = renderToStaticMarkup(React.createElement(InfographicSvg, { model, idPrefix: "test" }));
  assert.match(svg, /viewBox="0 0 1500 2000"/);
  assert.match(svg, /이동 수단/);
});
