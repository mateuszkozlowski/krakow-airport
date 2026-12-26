import { test } from "node:test";
import assert from "node:assert/strict";
import type { Assessment, Level, Period } from "../src/lib/weather/model";
import { observation } from "../src/lib/weather/parse";
import { hardestWindow, outlookReason } from "../src/lib/weather/outlook";

const now = Date.parse("2026-12-25T23:00:00Z");
const at = (h: number) => new Date(now + h * 3600000).toISOString();
const conditions = observation(
  "EPKK 252300Z 25004KT 7000 NSC 04/02 Q1013",
  at(0),
).conditions;
const assessment = (
  level: Level | null,
  reasons: string[] = [],
): Assessment => ({ level, reasons, basis: "visibility", crosswind: null });
function period(start: number, end: number, level: Level | null): Period {
  return {
    start: at(start),
    end: at(end),
    source: "TAF",
    conditions,
    arrival: assessment(level),
    departure: assessment(level),
    scenarios: [],
  };
}

function possible(
  start: number,
  end: number,
  base: Level,
  level: Level,
  probability: number | null,
): Period {
  return {
    ...period(start, end, base),
    scenarios: [
      {
        kind: probability === null ? "TEMPO" : "PROB TEMPO",
        probability,
        conditions,
        arrival: assessment(level),
        departure: assessment(level),
      },
    ],
  };
}

test("the daily outlook selects the worst weather window instead of assuming a flight time", () => {
  const data = [
    period(0, 19, 1),
    period(19, 20, 3),
    period(20, 22, 3),
    period(22, 48, 1),
  ];
  const daily = hardestWindow(data, "departure", now);
  assert.equal(daily?.start, at(19));
  assert.equal(daily?.end, at(22));
  assert.equal(daily?.level, 3);
  assert.equal(daily?.complete, true);
});

test("the full forecast can point to later bad weather beyond the daily outlook", () => {
  const data = [period(0, 26, 1), period(26, 28, 4), period(28, 48, 1)];
  assert.equal(hardestWindow(data, "arrival", now)?.level, 1);
  assert.equal(hardestWindow(data, "arrival", now, 48)?.start, at(26));
});

test("worst windows respect temporary alternatives and the selected operation", () => {
  const p = period(6, 8, 1);
  p.scenarios = [
    {
      kind: "TEMPO",
      probability: 30,
      conditions,
      arrival: assessment(4, ["veryLowVisibility"]),
      departure: assessment(2, ["deicing"]),
    },
  ];
  assert.equal(
    hardestWindow([period(0, 6, 1), p, period(8, 24, 1)], "arrival", now)
      ?.level,
    4,
  );
  assert.equal(hardestWindow([p], "departure", now)?.level, 2);
  assert.equal(
    outlookReason(p, "arrival", "pl")?.text,
    "Okresowo: słaba widzialność · 30% szans",
  );
  assert.equal(p.scenarios[0].probability, 30);
});

test("unknown intervals and real gaps never qualify as a complete favourable day", () => {
  assert.equal(
    hardestWindow([period(0, 4, 1), period(5, 24, 1)], "arrival", now)
      ?.complete,
    false,
  );
  assert.equal(
    hardestWindow(
      [period(0, 4, 1), period(4, 5, null), period(5, 24, 1)],
      "arrival",
      now,
    )?.complete,
    false,
  );
  assert.equal(hardestWindow([period(0, 24, null)], "arrival", now), null);
});

test("a break between equally severe periods produces separate actionable windows", () => {
  const result = hardestWindow(
    [period(0, 1, 3), period(1, 2, 1), period(2, 3, 3)],
    "departure",
    now,
  );
  assert.equal(result?.start, at(0));
  assert.equal(result?.end, at(1));
});

test("a later prevailing maximum outranks an earlier low-probability maximum", () => {
  const early = possible(1, 2, 1, 4, 30);
  const later = period(6, 7, 4);
  const data = [
    period(0, 1, 1),
    early,
    period(2, 6, 1),
    later,
    period(7, 8, 4),
    period(8, 24, 1),
  ];
  const before = structuredClone(data);
  const result = hardestWindow(data, "departure", now);
  assert.strictEqual(result?.period, later);
  assert.equal(result?.level, 4);
  assert.equal(result?.start, at(6));
  assert.equal(result?.end, at(8));
  assert.equal(result?.complete, true);
  assert.deepEqual(data, before);
});

test("equal effective severity prefers higher base risk before quantified likelihood", () => {
  const early = possible(1, 2, 1, 4, 40);
  const later = possible(4, 5, 3, 4, 30);
  const result = hardestWindow([early, later], "arrival", now);
  assert.strictEqual(result?.period, later);
  assert.equal(result?.level, 4);
  assert.equal(result?.start, at(4));
});

test("quantified alternatives with equal base and effective severity prefer the higher stated probability", () => {
  const early = possible(1, 2, 1, 4, 30);
  const later = possible(4, 5, 1, 4, 40);
  assert.strictEqual(
    hardestWindow([later, early], "arrival", now)?.period,
    later,
  );
  later.scenarios[0].probability = 30;
  assert.strictEqual(
    hardestWindow([later, early], "arrival", now)?.period,
    early,
  );
});

test("unquantified temporary changes keep time order instead of becoming 100 percent", () => {
  for (const [earlierProbability, laterProbability] of [
    [null, 40],
    [30, null],
    [null, null],
  ] as const) {
    const early = possible(1, 2, 1, 4, earlierProbability);
    const later = possible(4, 5, 1, 4, laterProbability);
    assert.strictEqual(
      hardestWindow([later, early], "departure", now)?.period,
      early,
    );
  }
  const mixed = possible(1, 2, 1, 4, 30);
  mixed.scenarios.push({ ...mixed.scenarios[0], probability: null });
  assert.strictEqual(
    hardestWindow([mixed, possible(4, 5, 1, 4, 40)], "arrival", now)?.period,
    mixed,
  );
});

test("effective severity still outranks prevailing severity and window duration", () => {
  const prevailing = period(0, 20, 3);
  const possibleMaximum = possible(20, 21, 1, 4, 30);
  const result = hardestWindow([prevailing, possibleMaximum], "departure", now);
  assert.strictEqual(result?.period, possibleMaximum);
  assert.equal(result?.level, 4);
});

test("the chosen anchor extends through following equal maxima without rewinding into earlier possible risk", () => {
  const early = possible(1, 2, 1, 4, 30);
  const anchor = period(2, 3, 4);
  const later = possible(3, 4, 1, 4, 30);
  const result = hardestWindow(
    [early, anchor, later, period(4, 5, 2)],
    "arrival",
    now,
  );
  assert.strictEqual(result?.period, anchor);
  assert.equal(result?.start, at(2));
  assert.equal(result?.end, at(4));
});

test("anchor preference uses the chosen operation rather than another operation's prevailing risk", () => {
  const early = possible(1, 2, 1, 4, 30);
  const later = possible(4, 5, 1, 4, 30);
  early.arrival = assessment(4);
  later.departure = assessment(4);
  assert.strictEqual(
    hardestWindow([early, later], "arrival", now)?.period,
    early,
  );
  assert.strictEqual(
    hardestWindow([early, later], "departure", now)?.period,
    later,
  );
});

test("a worst TAF window ending exactly where model coverage starts is right-censored", () => {
  const airport = period(0, 2, 4);
  const model = { ...period(2, 24, 1), source: "model" as const };
  const result = hardestWindow([model, airport], "arrival", now);
  assert.equal(result?.end, at(2));
  assert.equal(result?.rightCensored, true);
  model.arrival = assessment(null);
  assert.equal(
    hardestWindow([airport, model], "arrival", now)?.rightCensored,
    true,
  );
});

test("right censoring does not manufacture persistence or a recovery at another boundary", () => {
  const airport = period(0, 2, 4);
  assert.equal(
    hardestWindow([airport, period(2, 24, 1)], "arrival", now)?.rightCensored,
    false,
  );
  assert.equal(
    hardestWindow(
      [airport, { ...period(3, 24, 1), source: "model" }],
      "arrival",
      now,
    )?.rightCensored,
    false,
  );
  const continuingModel = { ...period(2, 3, 4), source: "model" as const };
  const continued = hardestWindow(
    [airport, continuingModel, { ...period(3, 24, 1), source: "model" }],
    "arrival",
    now,
  );
  assert.equal(continued?.end, at(3));
  assert.equal(continued?.rightCensored, false);
  assert.equal(
    hardestWindow([period(0, 25, 4)], "arrival", now)?.rightCensored,
    false,
  );
});

test("expired periods and the exclusive horizon end cannot become an upcoming warning", () => {
  const result = hardestWindow(
    [period(-2, -1, 4), period(0, 24, 1), period(24, 25, 4)],
    "departure",
    now,
  );
  assert.equal(result?.level, 1);
  assert.equal(result?.end, at(24));
});

test("clear visibility can still explain a deicing warning without implying low visibility", () => {
  const p = period(0, 1, 2);
  p.departure.reasons = ["deicing"];
  p.conditions = { ...conditions, visibility: 9999 };
  assert.deepEqual(outlookReason(p, "departure", "pl"), {
    code: "deicing",
    text: "Możliwe odladzanie",
  });
  assert.equal(outlookReason(period(0, 1, 1), "departure", "pl"), null);
  assert.equal(outlookReason(period(0, 1, null), "departure", "pl"), null);
});

test("the short reason preserves gradual-change uncertainty and leaves its source unchanged", () => {
  const p = period(0, 2, 1);
  p.scenarios = [
    {
      kind: "BECMG",
      probability: null,
      conditions,
      arrival: assessment(3, ["lowCeiling"]),
      departure: assessment(1),
    },
  ];
  const before = structuredClone(p);
  assert.equal(
    outlookReason(p, "arrival", "en")?.text,
    "Possible change: low clouds",
  );
  assert.equal(outlookReason(p, "departure", "en"), null);
  assert.deepEqual(p, before);
});
