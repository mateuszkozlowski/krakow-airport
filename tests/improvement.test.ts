import { test } from "node:test";
import assert from "node:assert/strict";
import { improvement } from "../src/lib/weather/improvement";
import type {
  Assessment,
  Conditions,
  Level,
  Period,
  Scenario,
  Snapshot,
} from "../src/lib/weather/model";

const at = (hour: number, minute = 0) =>
  new Date(Date.UTC(2026, 11, 25, hour, minute)).toISOString();
const conditions: Conditions = {
  visibility: 9999,
  ceiling: 3000,
  wind: { direction: 250, speed: 5, gust: null, variable: false },
  weather: [],
  temperature: 5,
  dewpoint: 2,
  rvr: [],
  cavok: false,
};
const assessment = (level: Level | null): Assessment => ({
  level,
  reasons: [],
  crosswind: null,
  basis: level === null ? "missing" : "visibility",
});
const scenario = (level: Level | null): Scenario => ({
  kind: "TEMPO",
  probability: 40,
  conditions,
  arrival: assessment(level),
  departure: assessment(level),
});
function period(
  start: number,
  end: number,
  level: Level | null,
  overrides: Partial<Period> = {},
): Period {
  return {
    start: at(start),
    end: at(end),
    source: "TAF",
    conditions,
    arrival: assessment(level),
    departure: assessment(level),
    scenarios: [],
    ...overrides,
  };
}
function snapshot(forecast: Period[], current: Level | null = 1): Snapshot {
  const source = {
    state: "fresh",
    fetchedAt: at(7),
    detail: "fixture",
  } as const;
  return {
    version: 2,
    generatedAt: at(7),
    observed: null,
    history: [],
    forecast,
    current: { arrival: assessment(current), departure: assessment(current) },
    sources: { metar: source, taf: source, model: source, ensemble: source },
    ensemble: [],
    taf: null,
    fogSignal: null,
  };
}

test("a recovery before the selected disruption does not hide a later recovery", () => {
  const data = snapshot([
    period(8, 9, 4),
    period(9, 11, 1),
    period(11, 12, 3),
    period(12, 13, 2),
    period(13, 14, 1),
  ]);
  assert.equal(improvement(data, "arrival", at(11, 15)), at(12));
  assert.equal(data.current.arrival.level, 1, "current risk is not the gate");
});

test("a severe selected alternative can qualify even when its prevailing risk is low", () => {
  const data = snapshot([
    period(8, 9, 1, { scenarios: [scenario(4)] }),
    period(9, 11, 2, { scenarios: [scenario(1), scenario(2)] }),
  ]);
  assert.equal(improvement(data, "departure", at(8, 15)), at(9));
  assert.equal(data.forecast[0].departure.level, 1);
});

test("current severe weather does not offer recovery for a mild or unknown selected outlook", () => {
  for (const level of [1, 2, null] as const) {
    const selected = period(8, 9, level);
    if (level === null) selected.scenarios = [scenario(4)];
    assert.equal(
      improvement(snapshot([selected, period(9, 11, 1)], 4), "arrival", at(8)),
      null,
    );
  }
});

test("recovery uses the selected operation for both the gate and future windows", () => {
  const data = snapshot([
    period(8, 9, 4, { departure: assessment(1) }),
    period(9, 11, 1, { departure: assessment(4) }),
  ]);
  assert.equal(improvement(data, "arrival", at(8, 15)), at(9));
  assert.equal(improvement(data, "departure", at(8, 15)), null);
});

test("two continuous hours can span partial TAF periods and include level two", () => {
  const data = snapshot([
    period(8, 9, 3),
    period(9, 10, 2, { end: at(9, 40) }),
    period(9, 11, 1, { start: at(9, 40) }),
  ]);
  assert.equal(improvement(data, "arrival", at(8, 59)), at(9));
  data.forecast[2].end = at(10, 59);
  assert.equal(improvement(data, "arrival", at(8, 59)), null);
});

test("a forecast gap or model hour cannot complete the two-hour TAF window", () => {
  for (const interrupted of [
    [period(9, 10, 1), period(10, 11, 1, { start: at(10, 1) })],
    [period(9, 10, 1), period(10, 11, 1, { source: "model" })],
  ]) {
    const data = snapshot([
      period(8, 9, 4),
      ...interrupted,
      period(11, 12, 3),
      period(12, 14, 2),
    ]);
    assert.equal(improvement(data, "arrival", at(8)), at(12));
  }
});

test("severe or unknown alternatives interrupt recovery, including low-probability scenarios", () => {
  for (const level of [3, 4, null] as const) {
    const alternative = { ...scenario(level), probability: 30 };
    const data = snapshot([
      period(8, 9, 4),
      period(9, 10, 1),
      period(10, 11, 1, { scenarios: [alternative] }),
      period(11, 12, 1),
      period(12, 13, 2),
    ]);
    assert.equal(improvement(data, "arrival", at(8)), at(11));
  }
});

test("unknown prevailing risk cannot become part of a recovery window", () => {
  assert.equal(
    improvement(
      snapshot([period(8, 9, 4), period(9, 10, null), period(10, 11, 1)]),
      "arrival",
      at(8),
    ),
    null,
  );
});

test("selection must be valid and covered, using half-open period boundaries", () => {
  const data = snapshot([period(8, 9, 4), period(9, 11, 1)]);
  for (const selected of [null, "invalid", at(7), at(11)])
    assert.equal(improvement(data, "arrival", selected), null);
  assert.equal(improvement(data, "arrival", at(9)), null);
  assert.equal(improvement(data, "arrival", at(8, 59)), at(9));
});

test("forecast order is not changed when finding the next sustained recovery", () => {
  const data = snapshot([period(10, 11, 1), period(8, 9, 4), period(9, 10, 2)]);
  const before = structuredClone(data);
  assert.equal(improvement(data, "arrival", at(8, 15)), at(9));
  assert.deepEqual(data, before);
});
