import { test } from "node:test";
import assert from "node:assert/strict";
import {
  atmosphereImage,
  forecastAtmosphere,
} from "../src/lib/weather/atmosphere";
import { existsSync } from "node:fs";
import { observation } from "../src/lib/weather/parse";

const conditions = observation(
  "EPKK 251200Z 26005KT 9999 BKN030 05/02 Q1016",
  "2026-12-25T12:00:00Z",
).conditions;

test("decorative daylight follows the chosen date at Balice, including seasonal sunrise differences", () => {
  assert.equal(
    forecastAtmosphere("2026-12-25T05:00:00Z", conditions).light,
    "night",
  );
  assert.equal(
    forecastAtmosphere("2026-06-25T05:00:00Z", conditions).light,
    "day",
  );
  assert.equal(
    forecastAtmosphere("2026-12-25T12:00:00Z", conditions).light,
    "day",
  );
  assert.equal(
    forecastAtmosphere("2026-12-25T06:30:00Z", conditions).light,
    "twilight",
  );
  for (const [month, season] of [
    ["01", "winter"],
    ["04", "spring"],
    ["07", "summer"],
    ["10", "autumn"],
  ])
    assert.equal(
      forecastAtmosphere(`2026-${month}-15T12:00:00Z`, conditions).season,
      season,
    );
});

test("weather texture uses the selected prevailing forecast, without turning low visibility into reported fog", () => {
  for (const [weather, expected] of [
    [["FG"], "fog"],
    [["BR"], "mist"],
    [["RA"], "rain"],
    [["SN"], "snow"],
    [["TSRA"], "storm"],
  ] as const)
    assert.equal(
      forecastAtmosphere("2026-12-25T12:00:00Z", {
        ...conditions,
        weather: [...weather],
      }).weather,
      expected,
    );
  assert.equal(
    forecastAtmosphere("2026-12-25T12:00:00Z", {
      ...conditions,
      visibility: 400,
      weather: [],
    }).weather,
    "mist",
  );
  assert.deepEqual(conditions.weather, []);
});

test("missing forecast data has a neutral background rather than fair weather", () => {
  assert.equal(
    forecastAtmosphere("2026-12-25T12:00:00Z", null).weather,
    "neutral",
  );
  assert.equal(forecastAtmosphere(null, conditions).weather, "neutral");
  assert.equal(forecastAtmosphere("invalid", conditions).weather, "neutral");
});

test("day, night, fog and snow use distinct existing artwork and unknown forecasts use none", () => {
  const scene = { light: "day", season: "winter", weather: "cloudy" } as const;
  const assets = [
    atmosphereImage(scene),
    atmosphereImage({ ...scene, light: "night" }),
    atmosphereImage({ ...scene, weather: "fog" }),
    atmosphereImage({ ...scene, weather: "snow" }),
  ];
  assert.equal(new Set(assets).size, 4);
  for (const asset of assets) assert(asset && existsSync(`public${asset}`));
  assert.equal(atmosphereImage({ ...scene, weather: "neutral" }), null);
  assert.equal(
    atmosphereImage({ ...scene, weather: "storm" }),
    "/weather-sky.png",
  );
});
