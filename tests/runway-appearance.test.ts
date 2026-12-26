import { test } from "node:test";
import assert from "node:assert/strict";
import type { Conditions } from "../src/lib/weather/model";
import { runwayAppearance } from "../src/lib/weather/runway-appearance";

const clear: Conditions = {
  visibility: 9999,
  ceiling: null,
  weather: [],
  wind: null,
  temperature: null,
  dewpoint: null,
  rvr: [],
  cavok: false,
};

test("runway keeps missing visibility unknown even with RVR or a weather code", () => {
  assert.equal(runwayAppearance(null), null);
  assert.equal(runwayAppearance({ ...clear, visibility: null }), null);
  assert.equal(
    runwayAppearance({ ...clear, visibility: null, weather: ["+SN", "FG"] }),
    null,
  );
  assert.equal(
    runwayAppearance({
      ...clear,
      visibility: null,
      rvr: [
        {
          runway: "25",
          min: 200,
          max: null,
          minQualifier: null,
          maxQualifier: null,
          trend: null,
        },
      ],
    }),
    null,
  );
});

test("runway preserves source visibility, with rendering bounds only", () => {
  for (const [visibility, rendered] of [
    [0, 50],
    [20, 50],
    [100, 100],
    [5000, 5000],
    [9999, 9999],
    [50000, 50000],
    [100000, 50000],
  ])
    assert.equal(runwayAppearance({ ...clear, visibility })!.v, rendered);
  for (const visibility of [-1, NaN, Infinity, -Infinity])
    assert.equal(runwayAppearance({ ...clear, visibility }), null);
});

test("nearby and recent weather do not become local rain, storms or funnels", () => {
  const visual = runwayAppearance({
    ...clear,
    weather: ["VCTSRA", "RETSRA", "VCFC", "REFC", "VCSN", "RERA"],
  })!;
  assert.equal(visual.rain, 0);
  assert.equal(visual.snow, 0);
  assert.equal(visual.storm, 0);
  assert.equal(visual.funnel, 0);
  assert.equal(visual.squall, 0);
  assert.deepEqual(visual, runwayAppearance(clear));
});

test("shallow or patchy fog does not replace reported visibility", () => {
  const shallow = runwayAppearance({
    ...clear,
    visibility: 5000,
    weather: ["MIFG"],
  })!;
  assert.equal(shallow.v, 5000);
  assert.equal(shallow.shallow, 1);
  assert.equal(shallow.patch, 0);
  const patch = runwayAppearance({
    ...clear,
    visibility: 9999,
    weather: ["BCFG"],
  })!;
  assert.equal(patch.v, 9999);
  assert.equal(patch.patch, 1);
  assert.equal(patch.shallow, 0.6);
});

test("local precipitation follows type and intensity without inventing fog", () => {
  const light = runwayAppearance({ ...clear, weather: ["-RA"] })!;
  const heavy = runwayAppearance({ ...clear, weather: ["+RA"] })!;
  assert.equal(light.rain, 0.35);
  assert.equal(heavy.rain, 1);
  assert.equal(heavy.v, 9999);
  const snow = runwayAppearance({ ...clear, weather: ["SN", "BLSN"] })!;
  assert.equal(snow.snow, 0.65);
  assert.equal(snow.blow, 1);
  assert.equal(snow.rain, 0);
  const drift = runwayAppearance({ ...clear, weather: ["DRSN"] })!;
  assert.equal(drift.snow, 0);
  assert.equal(drift.blow, 0.5);
  const storm = runwayAppearance({ ...clear, weather: ["+TSRAGR"] })!;
  assert.equal(storm.storm, 1);
  assert.equal(storm.hail, 1);
  assert.equal(storm.rain, 1);
});

test("unknown cloud base stays unknown and missing wind is calm", () => {
  const visual = runwayAppearance(clear)!;
  assert.equal(visual.ceil, null);
  assert.equal(visual.cloud, 0.5);
  assert.equal(visual.wind, 0);
  for (const ceiling of [-1, NaN, Infinity]) {
    const invalid = runwayAppearance({ ...clear, ceiling })!;
    assert.equal(invalid.ceil, null);
    assert.equal(invalid.cloud, 0.5);
  }
  assert.equal(runwayAppearance({ ...clear, ceiling: 0 })!.ceil, 0);
  assert.equal(runwayAppearance({ ...clear, ceiling: 0 })!.cloud, 1);
  assert.equal(
    runwayAppearance({
      ...clear,
      wind: { direction: 250, speed: 10, gust: 30, variable: false },
    })!.wind,
    0.6,
  );
});

test("runway ignores RVR changes and never mutates weather input", () => {
  const source = structuredClone({
    ...clear,
    weather: ["+RA", "BR"],
    wind: { direction: 250, speed: 10, gust: 20, variable: false },
  });
  const before = structuredClone(source);
  const visual = runwayAppearance(source);
  assert.deepEqual(source, before);
  assert.deepEqual(
    runwayAppearance({
      ...source,
      rvr: [
        {
          runway: "25",
          min: 100,
          max: null,
          minQualifier: null,
          maxQualifier: null,
          trend: null,
        },
      ],
    }),
    visual,
  );
});
