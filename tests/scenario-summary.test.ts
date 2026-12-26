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
import { assess } from "../src/lib/weather/engine";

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

function assessedPeriod(base: Conditions, alternatives: Scenario[]): Period {
  return {
    ...period(alternatives),
    conditions: base,
    arrival: assess(base, "arrival"),
    departure: assess(base, "departure"),
  };
}

function assessedScenario(
  value: Conditions,
  overrides: Partial<Scenario> = {},
): Scenario {
  return scenario(1, {
    conditions: value,
    arrival: assess(value, "arrival"),
    departure: assess(value, "departure"),
    ...overrides,
  });
}

test("arrival4 at500m and100ft still reveals TEMPO100m and0ft with identical risk reasons", () => {
  const base = {
    ...conditions,
    visibility: 500,
    ceiling: 100,
    weather: ["FZFG"],
  };
  const temporary = assessedScenario({ ...base, visibility: 100, ceiling: 0 });
  const input = assessedPeriod(base, [temporary]);
  assert.equal(input.arrival.level, 4);
  assert.equal(temporary.arrival.level, 4);
  assert.deepEqual(temporary.arrival.reasons, input.arrival.reasons);
  assert.equal(selectScenario(input, "arrival").primary, temporary);
  assert.equal(temporary.conditions.visibility, 100);
  assert.equal(temporary.conditions.ceiling, 0);
  assert.equal(temporary.kind, "TEMPO");
});

test("same-band numeric selection preserves a PROB scenario and stable ties without weighting chance", () => {
  const base = { ...conditions, visibility: 500, ceiling: 100 };
  const possible = assessedScenario(
    { ...base, visibility: 100, ceiling: 0 },
    { kind: "PROB30 TEMPO", probability: 30 },
  );
  const later = assessedScenario({ ...base, visibility: 50, ceiling: 0 });
  const input = assessedPeriod(base, [possible, later]);
  const before = structuredClone(input);
  const result = selectScenario(input, "arrival");
  assert.equal(result.primary, possible);
  assert.equal(result.primary.probability, 30);
  assert.equal(result.primary.kind, "PROB30 TEMPO");
  assert.equal(result.primary.conditions.visibility, 100);
  assert.deepEqual(result.others, [later]);
  assert.deepEqual(input, before);
});

test("an improving visibility code in the same severe cloud band is not a new hazard", () => {
  const base = { ...conditions, visibility: 700, ceiling: 100 };
  const improving = assessedScenario({
    ...base,
    visibility: 1200,
    ceiling: 150,
  });
  const input = assessedPeriod(base, [improving]);
  assert.equal(input.arrival.level, 4);
  assert.equal(improving.arrival.level, 4);
  assert.notDeepEqual(input.arrival.reasons, improving.arrival.reasons);
  assert.equal(selectScenario(input, "arrival").primary, null);
});

test("equal-band lower cloud or stronger reported wind and gust can each expose an intact alternative", () => {
  const base = { ...conditions, visibility: 100, ceiling: 100 };
  for (const changed of [
    { ...base, ceiling: 0 },
    { ...base, wind: { ...base.wind!, speed: 10 } },
    { ...base, wind: { ...base.wind!, gust: 12 } },
  ]) {
    const alternative = assessedScenario(changed);
    assert.equal(
      selectScenario(assessedPeriod(base, [alternative]), "arrival").primary,
      alternative,
    );
  }
  const strongerGust = { ...base, wind: { ...base.wind!, gust: 20 } };
  const improving = assessedScenario({
    ...strongerGust,
    visibility: 200,
    ceiling: 150,
    wind: { ...base.wind!, speed: 3, gust: 15 },
  });
  assert.equal(
    selectScenario(assessedPeriod(strongerGust, [improving]), "arrival")
      .primary,
    null,
  );
});

test("same-runway RVR minima, ranges and qualified bounds remain distinct", () => {
  const reading = {
    runway: "25",
    min: 500,
    max: null,
    minQualifier: null,
    maxQualifier: null,
    trend: null,
  } as const;
  const base = { ...conditions, visibility: 100, ceiling: 100, rvr: [reading] };
  for (const rvr of [
    [{ ...reading, min: 100 }],
    [{ ...reading, minQualifier: "M" as const }],
  ]) {
    const alternative = assessedScenario({ ...base, rvr });
    const result = selectScenario(
      assessedPeriod(base, [alternative]),
      "arrival",
    );
    assert.equal(result.primary, alternative);
    assert.equal(result.primary.conditions.rvr, rvr);
  }
  const ranged = { ...base, rvr: [{ ...reading, max: 1000 }] };
  const reducedRange = assessedScenario({
    ...ranged,
    rvr: [{ ...reading, max: 700 }],
  });
  assert.equal(
    selectScenario(assessedPeriod(ranged, [reducedRange]), "arrival").primary,
    reducedRange,
  );
  const above = { ...base, rvr: [{ ...reading, minQualifier: "P" as const }] };
  const exact = assessedScenario(base);
  assert.equal(
    selectScenario(assessedPeriod(above, [exact]), "arrival").primary,
    exact,
  );
});

test("RVR improvement, an incomparable bound or another runway does not establish worse readings", () => {
  const reading = {
    runway: "25",
    min: 500,
    max: null,
    minQualifier: null,
    maxQualifier: null,
    trend: null,
  } as const;
  const base = { ...conditions, visibility: 100, ceiling: 100, rvr: [reading] };
  for (const changed of [
    { ...reading, min: 600 },
    { ...reading, minQualifier: "P" as const },
    { ...reading, min: 400, minQualifier: "P" as const },
    { ...reading, runway: "07", min: 100 },
  ]) {
    const alternative = assessedScenario({ ...base, rvr: [changed] });
    assert.equal(
      selectScenario(assessedPeriod(base, [alternative]), "arrival").primary,
      null,
    );
  }
});

test("missing baseline fields and differences hidden by existing display rounding do not imply deterioration", () => {
  const base = { ...conditions, visibility: 10000, ceiling: 100 };
  const alternative = assessedScenario({
    ...base,
    visibility: 9999,
    ceiling: 99.9,
    wind: { ...base.wind!, speed: 4.01 },
  });
  assert.equal(
    selectScenario(assessedPeriod(base, [alternative]), "arrival").primary,
    null,
  );
  const missing = { ...base, visibility: null, ceiling: null, wind: null };
  const input = period(
    [scenario(4, { conditions: { ...base, visibility: 100 } })],
    4,
  );
  input.conditions = missing;
  assert.equal(selectScenario(input, "arrival").primary, null);
});
