import { test } from "node:test";
import assert from "node:assert/strict";
import type { Conditions, Period, Snapshot } from "../src/lib/weather/model";
import {
  mergeForecastCoverage,
  displayForecast,
  shareForecastPeriod,
} from "../src/lib/weather/forecast";
import { shareForecastPeriod as sharedGate } from "../src/lib/weather/share";
import { flightOutlook, passengerOutlook } from "../src/lib/weather/presentation";
import { timelineRiskLines } from "../src/lib/weather/timeline-lines";

const now = Date.parse("2027-06-25T10:00:00Z");
const minute = 60000;
const hour = 60 * minute;
const at = (offset = 0) => new Date(now + offset).toISOString();
const missingConditions: Conditions = {
  visibility: null,
  ceiling: null,
  wind: null,
  weather: [],
  temperature: null,
  dewpoint: null,
  rvr: [],
  cavok: false,
};

function fixture(): Pick<Snapshot, "forecast" | "sources" | "taf"> {
  const conditions: Conditions = {
    visibility: 200,
    ceiling: 100,
    wind: { direction: 170, speed: 30, gust: 40, variable: false },
    weather: ["FZRA"],
    temperature: -2,
    dewpoint: -3,
    rvr: [
      {
        runway: "07",
        min: 200,
        max: 400,
        minQualifier: "M",
        maxQualifier: null,
        trend: "D",
      },
    ],
    cavok: false,
    windShear: true,
    snowfallCm: 1.2,
    cape: 500,
  };
  const assessment = () => ({
    level: 4 as const,
    reasons: ["freezingRain"],
    crosswind: 40,
    basis: "rvr" as const,
  });
  const period: Period = {
    start: at(-minute),
    end: at(6 * hour),
    source: "TAF",
    conditions,
    arrival: assessment(),
    departure: assessment(),
    scenarios: [
      {
        kind: "PROB40 TEMPO",
        probability: 40,
        conditions: structuredClone(conditions),
        arrival: assessment(),
        departure: assessment(),
      },
    ],
  };
  const fresh = () => ({
    state: "fresh" as const,
    fetchedAt: at(),
    detail: "fixture",
  });
  return {
    forecast: [period],
    sources: {
      metar: fresh(),
      taf: fresh(),
      model: fresh(),
      ensemble: fresh(),
    },
    taf: { issued: at(-hour), end: at(12 * hour), raw: "fixture" },
  };
}

test("fresh display periods preserve identity and the existing share gate", () => {
  const data = fixture();
  const original = structuredClone(data);
  assert.strictEqual(sharedGate, shareForecastPeriod);
  assert.strictEqual(displayForecast(data, now)[0], data.forecast[0]);
  assert.strictEqual(
    shareForecastPeriod(data, at(hour), now),
    data.forecast[0],
  );
  data.forecast[0].source = "model";
  data.taf = null;
  assert.strictEqual(displayForecast(data, now)[0], data.forecast[0]);
  data.forecast[0].source = "TAF";
  data.taf = original.taf;
  assert.deepEqual(data, original);
});

test("aging strips stale assessments and every metric from base and scenarios", () => {
  const data = fixture();
  data.sources.taf.fetchedAt = at(-29 * minute);
  const original = structuredClone(data);
  assert.strictEqual(displayForecast(data, now)[0], data.forecast[0]);
  const period = displayForecast(data, now + 121000)[0];
  assert.notStrictEqual(period, data.forecast[0]);
  assert.deepEqual(period.conditions, missingConditions);
  assert.equal(period.start, original.forecast[0].start);
  assert.equal(period.end, original.forecast[0].end);
  assert.equal(period.source, "TAF");
  assert.equal(period.scenarios.length, 1);
  assert.equal(period.scenarios[0].kind, "PROB40 TEMPO");
  assert.equal(period.scenarios[0].probability, 40);
  assert.deepEqual(period.scenarios[0].conditions, missingConditions);
  for (const operation of ["arrival", "departure"] as const) {
    const expected = {
      level: null,
      reasons: ["missing"],
      crosswind: null,
      basis: "missing",
    };
    assert.deepEqual(period[operation], expected);
    assert.deepEqual(period.scenarios[0][operation], expected);
    assert.equal(flightOutlook(period, operation, "en").level, null);
    assert.deepEqual(timelineRiskLines([period], operation), {
      base: [],
      possible: [],
    });
  }
  assert.deepEqual(data, original);
});

test("TAF display keeps strict fetch, issue and validity boundaries", () => {
  for (const [age, eligible] of [
    [30 * minute, true],
    [30 * minute + 1, false],
    [-1, false],
  ] as const) {
    const data = fixture();
    data.sources.taf.fetchedAt = at(-age);
    assert.equal(displayForecast(data, now)[0] === data.forecast[0], eligible);
  }
  for (const [age, eligible] of [
    [12 * hour, true],
    [12 * hour + 1, false],
    [-1, false],
  ] as const) {
    const data = fixture();
    data.taf!.issued = at(-age);
    assert.equal(displayForecast(data, now)[0] === data.forecast[0], eligible);
  }
  const expired = fixture();
  expired.taf!.end = at();
  assert.equal(displayForecast(expired, now)[0].arrival.level, null);
  expired.taf = null;
  assert.equal(displayForecast(expired, now)[0].arrival.level, null);
});

test("model display is fresh below one hour, never at or after that boundary", () => {
  for (const [age, eligible] of [
    [hour - 1, true],
    [hour, false],
    [hour + 1, false],
    [-1, false],
  ] as const) {
    const data = fixture();
    data.forecast[0].source = "model";
    data.sources.model.fetchedAt = at(-age);
    assert.equal(displayForecast(data, now)[0] === data.forecast[0], eligible);
  }
});

test("missing, stale, future and invalid source information cannot stay coloured", () => {
  for (const state of ["missing", "stale", "disabled"] as const) {
    const data = fixture();
    data.sources.taf.state = state;
    assert.equal(displayForecast(data, now)[0].arrival.level, null);
  }
  for (const stamp of [null, "not-a-date"]) {
    const data = fixture();
    data.sources.taf.fetchedAt = stamp;
    assert.equal(displayForecast(data, now)[0].arrival.level, null);
  }
  for (const invalidNow of [NaN, Infinity, -Infinity, 1e100]) {
    assert.equal(displayForecast(fixture(), invalidNow)[0].arrival.level, null);
  }
});

test("ongoing intervals remain usable, while expired and uncovered intervals stay unknown", () => {
  const data = fixture();
  assert.strictEqual(displayForecast(data, now)[0], data.forecast[0]);
  assert.equal(
    displayForecast(data, Date.parse(data.forecast[0].end))[0].arrival.level,
    null,
  );
  data.forecast[0].start = at(49 * hour);
  data.forecast[0].end = at(50 * hour);
  assert.equal(displayForecast(data, now)[0].arrival.level, null);
});

test("sanitizing one source preserves fresh periods and real UTC gaps without mutation", () => {
  const data = fixture();
  data.forecast[0].end = at(hour);
  const later = structuredClone(data.forecast[0]);
  later.start = at(2 * hour);
  later.end = at(3 * hour);
  later.source = "model";
  data.forecast.push(later);
  data.sources.model.fetchedAt = at(-hour);
  const original = structuredClone(data);
  const shown = displayForecast(data, now);
  assert.equal(shown.length, 2);
  assert.strictEqual(shown[0], data.forecast[0]);
  assert.equal(shown[1].arrival.level, null);
  assert.deepEqual(
    shown.map(({ start, end, source }) => ({ start, end, source })),
    original.forecast.map(({ start, end, source }) => ({ start, end, source })),
  );
  assert.notEqual(shown[0].end, shown[1].start);
  assert.deepEqual(data, original);
});

test("area-model arrivals cannot look favourable without cloud-base data, while known hazards remain", () => {
  const data = fixture();
  const p = data.forecast[0];
  p.source = "model";
  p.conditions = {
    ...missingConditions,
    visibility: 10000,
    wind: { direction: 250, speed: 4, gust: null, variable: false },
  };
  p.scenarios = [];
  p.arrival = { level: 1, reasons: [], crosswind: 1, basis: "visibility" };
  p.departure = { ...p.arrival };
  const before = structuredClone(p);
  assert.equal(flightOutlook(p, "arrival", "pl").level, null);
  assert.equal(flightOutlook(p, "departure", "en").level, 1);
  const shown = displayForecast(data, now)[0];
  assert.equal(shown.arrival.level, null);
  assert.ok(shown.arrival.reasons.includes("missingCeiling"));
  assert.equal(shown.conditions.visibility, 10000);
  assert.deepEqual(p, before);
  p.arrival = { ...p.arrival, level: 3, reasons: ["crosswind"] };
  assert.equal(flightOutlook(p, "arrival", "pl").level, 3);
  p.arrival = { ...p.arrival, level: 1, reasons: [] };
  p.conditions.cavok = true;
  assert.equal(flightOutlook(p, "arrival", "pl").level, 1);
  p.conditions.cavok = false;
  p.source = "TAF";
  assert.equal(flightOutlook(p, "arrival", "pl").level, 1);
});

test("good visibility is described separately from unknown arrival risk", () => {
  const p = fixture().forecast[0];
  p.source = "model";
  p.conditions = { ...missingConditions, visibility: 7200, wind: { direction: 250, speed: 4, gust: null, variable: false } };
  p.scenarios = [];
  p.arrival = { level: 1, reasons: [], crosswind: 1, basis: "visibility" };
  p.departure = { ...p.arrival };
  assert.deepEqual(passengerOutlook(p, "arrival", "pl"), { level: null, message: "Na razie nie widać utrudnień", tone: "visibility" });
  assert.deepEqual(passengerOutlook(p, "arrival", "en"), { level: null, message: "No sign of disruption so far", tone: "visibility" });
  assert.equal(passengerOutlook(p, "departure", "pl").level, 1);
  p.conditions.visibility = 3000;
  assert.deepEqual(passengerOutlook(p, "arrival", "pl"), { level: null, message: "Na razie nie widać utrudnień", tone: "visibility" });
  assert.deepEqual(passengerOutlook(p, "arrival", "en"), { level: null, message: "No sign of disruption so far", tone: "visibility" });
  // Live periods arrive with the ceiling already marked as missing.
  p.arrival = { level: null, reasons: ["missingCeiling"], crosswind: 1, basis: "visibility" };
  assert.equal(passengerOutlook(p, "arrival", "pl").tone, "visibility");
  p.conditions.visibility = 7200;
  p.arrival = { level: 3, reasons: ["thunderstorm"], crosswind: 1, basis: "visibility" };
  assert.equal(passengerOutlook(p, "arrival", "pl").level, 3);
  p.arrival = { level: 1, reasons: [], crosswind: 1, basis: "visibility" };
  p.scenarios = [{ kind: "TEMPO", probability: null, conditions: p.conditions, arrival: { level: 4, reasons: ["veryLowVisibility"], crosswind: null, basis: "visibility" }, departure: p.departure }];
  assert.equal(passengerOutlook(p, "arrival", "pl").tone, undefined);
  assert.equal(passengerOutlook(null, "arrival", "pl").tone, undefined);
});

test("a PROB scenario stays out of the headline but keeps its level on the timeline", () => {
  const p = fixture().forecast[0];
  const fog = { level: 4, reasons: ["veryLowVisibility"], crosswind: null, basis: "visibility" } as const;
  const calm = { level: 1, reasons: [], crosswind: 1, basis: "visibility" } as const;
  const scenario = (kind: string, probability: number | null) =>
    ({ kind, probability, conditions: p.conditions, arrival: { ...fog, reasons: [...fog.reasons] }, departure: { ...fog, reasons: [...fog.reasons] } });
  p.arrival = { ...calm, reasons: [] };
  p.departure = { ...calm, reasons: [] };
  p.scenarios = [scenario("PROB", 30)];
  assert.deepEqual(passengerOutlook(p, "departure", "pl"), { level: 4, headline: 1, message: "Pogoda raczej nie utrudni startu.", chance: 30, tone: "chance" });
  assert.equal(flightOutlook(p, "departure", "pl").level, 4);
  p.departure.level = 2;
  assert.deepEqual(passengerOutlook(p, "departure", "pl"), { level: 4, headline: 2, message: "Możliwe opóźnienia odlotów.", chance: 30 });
  p.departure.level = 4;
  assert.equal(passengerOutlook(p, "departure", "pl").message, "Pogoda może uniemożliwić start.");
  p.scenarios = [scenario("TEMPO", null)];
  assert.deepEqual(passengerOutlook(p, "arrival", "en"), { level: 4, headline: 3, message: "Major disruption to landings is possible." });
  p.scenarios = [scenario("BECMG", null)];
  assert.deepEqual(passengerOutlook(p, "arrival", "en"), { level: 4, message: "Weather may prevent landings." });
});

test("model fills only genuine TAF coverage gaps", () => {
  const original = fixture().forecast[0];
  const taf = [
    { ...original, start: at(hour), end: at(2 * hour) },
    { ...original, start: at(3 * hour), end: at(4 * hour) },
  ];
  const model = [{ ...original, source: "model" as const, start: at(), end: at(5 * hour) }];
  const merged = mergeForecastCoverage(taf, model);
  assert.deepEqual(merged.map(p => [p.source, p.start, p.end]), [
    ["model", at(), at(hour)], ["TAF", at(hour), at(2 * hour)],
    ["model", at(2 * hour), at(3 * hour)], ["TAF", at(3 * hour), at(4 * hour)],
    ["model", at(4 * hour), at(5 * hour)],
  ]);
  assert.equal(mergeForecastCoverage([], model).length, 1);
  assert.equal(mergeForecastCoverage(taf, []).length, 2);
});
