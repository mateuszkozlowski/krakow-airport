import { test } from "node:test";
import assert from "node:assert/strict";
import type {
  Assessment,
  Conditions,
  Level,
  Period,
  Scenario,
} from "../src/lib/weather/model";
import { selectScenario } from "../src/lib/weather/scenario-summary";

const conditions: Conditions = {
  visibility: 7000,
  ceiling: null,
  wind: { direction: 250, speed: 4, gust: null, variable: false },
  weather: [],
  temperature: 4,
  dewpoint: 2,
  rvr: [],
  cavok: false,
};
const assessment = (
  level: Level | null,
  reasons: string[] = [],
): Assessment => ({
  level,
  reasons,
  crosswind: null,
  basis: level === null ? "missing" : "visibility",
});
function scenario(
  level: Level | null,
  overrides: Partial<Scenario> = {},
): Scenario {
  return {
    kind: "TEMPO",
    probability: null,
    conditions,
    arrival: assessment(level),
    departure: assessment(level),
    ...overrides,
  };
}
function period(scenarios: Scenario[], level: Level | null = 1): Period {
  return {
    start: "2026-12-26T02:00:00Z",
    end: "2026-12-26T03:00:00Z",
    source: "TAF",
    conditions,
    arrival: assessment(level),
    departure: assessment(level),
    scenarios,
  };
}

test("03:00 selects the intact 30% temporary scenario rather than a collection of extrema", () => {
  const trend = scenario(2, {
    kind: "BECMG",
    conditions: { ...conditions, visibility: 4500, ceiling: 500 },
  });
  const temporary = scenario(3, {
    conditions: { ...conditions, visibility: 1200, ceiling: 300 },
  });
  const possibleTemporary = scenario(4, {
    kind: "PROB30 TEMPO",
    probability: 30,
    conditions: { ...conditions, visibility: 500, ceiling: 100 },
  });
  const input = period([trend, temporary, possibleTemporary]);
  const { primary, others } = selectScenario(input, "arrival");
  assert.equal(primary, possibleTemporary);
  assert.equal(primary?.conditions, possibleTemporary.conditions);
  assert.equal(primary?.conditions.visibility, 500);
  assert.equal(primary?.conditions.ceiling, 100);
  assert.equal(Math.round(primary!.conditions.ceiling! * 0.3048), 30);
  assert.equal(primary?.probability, 30);
  assert.equal(primary?.conditions.wind?.speed, 4);
  assert.deepEqual(others, [trend, temporary]);
});

test("the chosen operation determines the principal alternative", () => {
  const fog = scenario(4, { departure: assessment(2) });
  const wind = scenario(3, { departure: assessment(4) });
  const input = period([fog, wind]);
  assert.equal(selectScenario(input, "arrival").primary, fog);
  assert.equal(selectScenario(input, "departure").primary, wind);
});

test("equal severity keeps source order without treating unquantified weather as a higher probability", () => {
  const first = scenario(4, { probability: 30 });
  const second = scenario(4);
  const result = selectScenario(period([first, second]), "arrival");
  assert.equal(result.primary, first);
  assert.equal(result.primary?.probability, 30);
  assert.deepEqual(result.others, [second]);
});

test("unknown alternatives remain available alongside a known principal deterioration", () => {
  const unknownBefore = scenario(null);
  const severe = scenario(3);
  const unknownAfter = scenario(null);
  const result = selectScenario(
    period([unknownBefore, severe, unknownAfter]),
    "arrival",
  );
  assert.equal(result.primary, severe);
  assert.deepEqual(result.others, [unknownBefore, unknownAfter]);
  const allUnknown = selectScenario(period([unknownBefore]), "arrival");
  assert.equal(allUnknown.primary, null);
  assert.deepEqual(allUnknown.others, [unknownBefore]);
});

test("an unknown prevailing assessment does not imply a known safe baseline", () => {
  const severe = scenario(4);
  const result = selectScenario(period([severe], null), "arrival");
  assert.equal(result.primary, null);
  assert.deepEqual(result.others, [severe]);
});

test("a same-level independent hazard can be primary only when no higher severity exists", () => {
  const unchanged = scenario(2, { arrival: assessment(2, ["lowVisibility"]) });
  const deicing = scenario(2, { arrival: assessment(2, ["deicing"]) });
  const input = period([unchanged, deicing], 2);
  input.arrival.reasons = ["lowVisibility"];
  assert.equal(selectScenario(input, "arrival").primary, deicing);
  const severe = scenario(3);
  input.scenarios.push(severe);
  assert.equal(selectScenario(input, "arrival").primary, severe);
  assert.deepEqual(selectScenario(input, "arrival").others, [
    unchanged,
    deicing,
  ]);
});

test("unchanged, improving and empty alternatives do not manufacture a deterioration", () => {
  const unchanged = scenario(2);
  const improving = scenario(1);
  const result = selectScenario(period([unchanged, improving], 2), "arrival");
  assert.equal(result.primary, null);
  assert.deepEqual(result.others, [unchanged, improving]);
  assert.deepEqual(selectScenario(period([]), "arrival"), {
    primary: null,
    others: [],
  });
});

test("selection neither mutates source order nor changes scenario objects, bounds or probability", () => {
  const first = scenario(2);
  const severe = scenario(4, {
    probability: 30,
    conditions: {
      ...conditions,
      visibility: 1200,
      ceiling: 300,
      rvr: [
        {
          runway: "25",
          min: 500,
          max: null,
          minQualifier: "M",
          maxQualifier: null,
          trend: "D",
        },
      ],
    },
  });
  const input = period([first, severe, severe]);
  const before = structuredClone(input);
  const result = selectScenario(input, "arrival");
  assert.deepEqual(input, before);
  assert.equal(result.primary, severe);
  assert.equal(result.primary.conditions.rvr[0].minQualifier, "M");
  assert.deepEqual(result.others, [first, severe]);
  assert.notEqual(result.others, input.scenarios);
});
