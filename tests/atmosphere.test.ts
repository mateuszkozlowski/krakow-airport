import { test } from "node:test";
import assert from "node:assert/strict";
import {
  atmosphereImage,
  currentAtmosphere,
  forecastAtmosphere,
} from "../src/lib/weather/atmosphere";
import type {
  Conditions,
  Snapshot,
  SourceStatus,
} from "../src/lib/weather/model";
import { observation } from "../src/lib/weather/parse";

const now = Date.parse("2026-12-25T12:00:00Z");
const conditions = observation(
  "EPKK 251200Z 26005KT 9999 BKN030 05/02 Q1016",
  new Date(now).toISOString(),
).conditions;

function snapshot(
  at = now,
  currentConditions: Conditions = conditions,
): Pick<Snapshot, "observed" | "sources"> {
  const source: SourceStatus = {
    state: "fresh",
    fetchedAt: new Date(at).toISOString(),
    detail: "METAR EPKK",
  };
  return {
    observed: {
      at: new Date(at).toISOString(),
      raw: "EPKK",
      conditions: currentConditions,
    },
    sources: {
      metar: { ...source },
      taf: { ...source },
      model: { ...source },
      ensemble: { ...source },
    },
  };
}

test("the current backdrop ignores future selection and forecast weather", () => {
  const current = snapshot(now, { ...conditions, weather: ["FG"] });
  const firstSelection = {
    ...current,
    selected: "2026-12-25T23:00:00Z",
    forecast: [{ conditions: { ...conditions, weather: ["SN"] } }],
  };
  const secondSelection = {
    ...current,
    selected: "2027-06-25T05:00:00Z",
    forecast: [{ conditions: { ...conditions, weather: ["TSRA"] } }],
  };
  assert.deepEqual(currentAtmosphere(firstSelection, now), {
    light: "day",
    season: "winter",
    weather: "fog",
  });
  assert.deepEqual(
    currentAtmosphere(secondSelection, now),
    currentAtmosphere(firstSelection, now),
  );
});

test("daylight and season use current time, including twilight after an earlier night report", () => {
  for (const [at, light] of [
    ["2026-12-25T05:00:00Z", "night"],
    ["2026-06-25T05:00:00Z", "day"],
    ["2026-12-25T12:00:00Z", "day"],
    ["2026-12-25T06:30:00Z", "twilight"],
  ] as const) {
    const currentTime = Date.parse(at);
    const current = snapshot(currentTime);
    current.observed!.at = new Date(currentTime - 90 * 60000).toISOString();
    assert.equal(currentAtmosphere(current, currentTime).light, light);
  }
  for (const [month, season] of [
    ["01", "winter"],
    ["04", "spring"],
    ["07", "summer"],
    ["10", "autumn"],
  ]) {
    const currentTime = Date.parse(`2026-${month}-15T12:00:00Z`);
    assert.equal(
      currentAtmosphere(snapshot(currentTime), currentTime).season,
      season,
    );
  }
});

test("current observations accept ages from zero through 90 minutes and reject stale or future reports", () => {
  for (const age of [0, 90 * 60000]) {
    const current = snapshot();
    current.observed!.at = new Date(now - age).toISOString();
    assert.equal(currentAtmosphere(current, now).weather, "cloudy");
  }
  for (const at of [
    new Date(now - 90 * 60000 - 1).toISOString(),
    new Date(now + 1).toISOString(),
    "invalid",
  ]) {
    const current = snapshot();
    current.observed!.at = at;
    assert.equal(currentAtmosphere(current, now).weather, "neutral");
  }
});

test("current observations require a fetch aged zero through 10 minutes", () => {
  for (const age of [0, 10 * 60000]) {
    const current = snapshot();
    current.sources.metar.fetchedAt = new Date(now - age).toISOString();
    assert.equal(currentAtmosphere(current, now).weather, "cloudy");
  }
  for (const fetchedAt of [
    new Date(now - 10 * 60000 - 1).toISOString(),
    new Date(now + 1).toISOString(),
    "invalid",
    null,
  ]) {
    const current = snapshot();
    current.sources.metar.fetchedAt = fetchedAt;
    assert.equal(currentAtmosphere(current, now).weather, "neutral");
  }
});

test("missing observations, nonfresh sources and invalid clocks have no weather scene", () => {
  for (const state of ["stale", "missing", "disabled"] as const) {
    const current = snapshot();
    current.sources.metar.state = state;
    assert.equal(currentAtmosphere(current, now).weather, "neutral");
  }
  assert.equal(
    currentAtmosphere({ ...snapshot(), observed: null }, now).weather,
    "neutral",
  );
  for (const invalidTime of [NaN, Infinity, -Infinity, 1e16])
    assert.equal(currentAtmosphere(snapshot(), invalidTime).weather, "neutral");
});

test("explicit reported weather takes precedence over a measured cloud ceiling", () => {
  for (const [weather, expected] of [
    [["FG"], "fog"],
    [["BR"], "mist"],
    [["RA"], "rain"],
    [["FZRA"], "rain"],
    [["SN"], "snow"],
    [["TSRA"], "storm"],
  ] as const)
    assert.equal(
      currentAtmosphere(
        snapshot(now, { ...conditions, weather: [...weather] }),
        now,
      ).weather,
      expected,
    );
  assert.deepEqual(conditions.weather, []);
});

test("visibility, wind and CAVOK do not invent fair weather or mist", () => {
  for (const changes of [
    { visibility: 400 },
    { visibility: 10000 },
    { wind: { ...conditions.wind!, speed: 35, gust: 45 } },
    { cavok: true, visibility: 10000 },
  ])
    assert.equal(
      currentAtmosphere(
        snapshot(now, { ...conditions, ceiling: null, ...changes }),
        now,
      ).weather,
      "neutral",
    );
  assert.equal(
    currentAtmosphere(snapshot(now, { ...conditions, visibility: 400 }), now)
      .weather,
    "cloudy",
  );
});

test("missing conditions or invalid scene times stay neutral", () => {
  assert.equal(
    forecastAtmosphere(new Date(now).toISOString(), null).weather,
    "neutral",
  );
  assert.equal(forecastAtmosphere(null, conditions).weather, "neutral");
  assert.equal(forecastAtmosphere("invalid", conditions).weather, "neutral");
});

test("day, night, fog and snow use the new artwork paths; rain and storms use general clouds", () => {
  const scene = { light: "day", season: "winter", weather: "cloudy" } as const;
  const assets = [
    atmosphereImage(scene),
    atmosphereImage({ ...scene, light: "night" }),
    atmosphereImage({ ...scene, weather: "fog" }),
    atmosphereImage({ ...scene, weather: "snow" }),
  ];
  assert.deepEqual(assets, [
    "/weather/sky-day.png",
    "/weather/sky-night.png",
    "/weather/sky-fog.png",
    "/weather/sky-snow.png",
  ]);
  assert.equal(
    atmosphereImage({ ...scene, weather: "mist" }),
    "/weather/sky-fog.png",
  );
  assert.equal(atmosphereImage({ ...scene, weather: "neutral" }), null);
  for (const weather of ["rain", "storm"] as const)
    assert.equal(
      atmosphereImage({ ...scene, weather }),
      "/weather/sky-night.png",
    );
});
