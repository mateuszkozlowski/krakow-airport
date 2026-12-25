import { test } from "node:test";
import assert from "node:assert/strict";
import type {
  Assessment,
  Level,
  Period,
  Scenario,
} from "../src/lib/weather/model";
import { observation } from "../src/lib/weather/parse";
import {
  timelineRiskLines,
  type RiskLine,
} from "../src/lib/weather/timeline-lines";
import { timelineVisibilityLabels } from "../src/lib/weather/presentation";

const epoch = Date.parse("2026-10-25T00:00:00Z");
const at = (hour: number) => new Date(epoch + hour * 3600000).toISOString();
const assessment = (level: Level | null): Assessment => ({
  level,
  reasons: [],
  basis: level === null ? "missing" : "visibility",
  crosswind: null,
});
const conditions = observation(
  "EPKK 250000Z 25004KT 7000 NSC 03/02 Q1013",
  at(0),
).conditions;
function period(
  start: number,
  end: number,
  level: Level | null,
  alternative?: Level | null,
): Period {
  const scenarios: Scenario[] =
    alternative === undefined
      ? []
      : [
          {
            kind: "TEMPO",
            probability: null,
            conditions,
            arrival: assessment(alternative),
            departure: assessment(alternative),
          },
        ];
  return {
    start: at(start),
    end: at(end),
    source: "TAF",
    conditions,
    arrival: assessment(level),
    departure: assessment(level),
    scenarios,
  };
}
function noDiagonals(lines: RiskLine[]) {
  for (const line of lines)
    for (let i = 1; i < line.points.length; i++) {
      const a = line.points[i - 1],
        b = line.points[i];
      assert.ok(
        a.at === b.at || a.level === b.level,
        "every join is vertical or horizontal",
      );
      assert.ok(b.at >= a.at, "the stroke never travels backwards in time");
    }
}

test("one shared ridge joins rising and falling risk at exact partial-period boundaries", () => {
  const data = [
    period(0, 0.25, 1),
    period(0.25, 1.75, 4),
    period(1.75, 2, 2),
    period(2, 3, 1),
  ];
  const lines = timelineRiskLines(data, "arrival");
  assert.equal(lines.base.length, 1);
  assert.deepEqual(
    lines.base[0].points
      .filter((p) => p.at === Date.parse(at(0.25)))
      .map((p) => p.level),
    [1, 4],
  );
  assert.deepEqual(
    lines.base[0].points
      .filter((p) => p.at === Date.parse(at(1.75)))
      .map((p) => p.level),
    [4, 2],
  );
  assert.equal(lines.base[0].strokes.at(-1)?.end, Date.parse(at(3)));
  noDiagonals(lines.base);
});

test("real gaps and unknown base risk split the ridge instead of connecting through green", () => {
  const lines = timelineRiskLines(
    [period(0, 1, 1), period(2, 3, 4), period(3, 4, null), period(4, 5, 2)],
    "arrival",
  );
  assert.equal(lines.base.length, 3);
  assert.deepEqual(
    lines.base.map((l) => [l.points[0].at, l.points.at(-1)?.at]),
    [
      [0, 1],
      [2, 3],
      [4, 5],
    ].map(([a, b]) => [Date.parse(at(a)), Date.parse(at(b))]),
  );
  noDiagonals(lines.base);
});

test("the same possible risk has one roof and only two outer caps over changing base risk", () => {
  const data = [
    period(0, 1, 1, 4),
    period(1, 2, 2, 4),
    period(2, 3, 3, 4),
    period(3, 4, 1, 4),
  ];
  const line = timelineRiskLines(data, "arrival").possible;
  assert.equal(line.length, 1);
  assert.deepEqual(
    line[0].points.filter((p) => p.level !== 4),
    [
      { at: epoch, level: 1 },
      { at: Date.parse(at(4)), level: 1 },
    ],
  );
  assert.equal(line[0].strokes.length, 4);
  noDiagonals(line);
});

test("changing scenario levels make connected steps and end on the actual final base", () => {
  const line = timelineRiskLines(
    [period(0, 1, 1, 3), period(1, 2, 2, 4)],
    "arrival",
  ).possible;
  assert.equal(line.length, 1);
  assert.deepEqual(
    line[0].points
      .filter((p) => p.at === Date.parse(at(1)))
      .map((p) => p.level),
    [3, 4],
  );
  assert.deepEqual(line[0].points.at(-1), { at: Date.parse(at(2)), level: 2 });
  noDiagonals(line);
});

test("absent and unknown scenarios and real forecast gaps split possible envelopes", () => {
  const lines = timelineRiskLines(
    [
      period(0, 1, 1, 4),
      period(1, 2, 1),
      period(2, 3, 1, 3),
      period(3, 4, 1, null),
      period(5, 6, 1, 4),
    ],
    "arrival",
  );
  assert.equal(lines.possible.length, 3);
  noDiagonals(lines.possible);
});

test("a known alternative over an unknown base never gets an invented favourable cap", () => {
  const lines = timelineRiskLines([period(0, 1, null, 4)], "arrival");
  assert.equal(lines.base.length, 0);
  assert.deepEqual(lines.possible[0].points, [
    { at: epoch, level: 4 },
    { at: Date.parse(at(1)), level: 4 },
  ]);
});

test("risk strokes use the chosen operation and never mutate scenario probabilities or periods", () => {
  const data = [period(0, 1, 1, 4), period(1, 2, 1, 4)];
  data[0].scenarios[0].probability = 30;
  data[1].scenarios[0].probability = 40;
  for (const p of data) p.scenarios[0].departure.level = 1;
  const before = structuredClone(data);
  assert.equal(timelineRiskLines(data, "departure").possible.length, 0);
  assert.equal(timelineRiskLines(data, "arrival").possible.length, 1);
  assert.deepEqual(data, before);
});

test("UTC stroke positions retain distinct repeated Warsaw hours across DST", () => {
  const line = timelineRiskLines([period(0, 1, 1), period(1, 2, 3)], "arrival")
    .base[0];
  assert.equal(line.strokes[1].start - line.strokes[0].start, 3600000);
  noDiagonals([line]);
});

test("equal formatted visibility labels share a range while changed values and gaps remain", () => {
  const data = [
    period(0, 1, 1),
    period(1, 2, 1),
    period(2, 3, 1),
    period(4, 5, 1),
  ];
  data[2].conditions = { ...conditions, visibility: 1200 };
  const before = structuredClone(data);
  const labels = timelineVisibilityLabels(data, "pl");
  assert.deepEqual(
    labels.map((l) => l.value),
    ["7 km", "1,2 km", "—", "7 km"],
  );
  assert.equal(labels[0].until, Date.parse(at(2)));
  assert.equal(labels[2].at, Date.parse(at(3)));
  assert.deepEqual(data, before);
});

test("visibility label merging uses the displayed precision and preserves locale", () => {
  const data = [period(0, 1, 1), period(1, 2, 1)];
  data[0].conditions = { ...conditions, visibility: 3101 };
  data[1].conditions = { ...conditions, visibility: 3140 };
  assert.deepEqual(
    timelineVisibilityLabels(data, "en").map((l) => l.value),
    ["3.1 km"],
  );
  assert.deepEqual(
    timelineVisibilityLabels(data, "pl").map((l) => l.value),
    ["3,1 km"],
  );
});

test("visibility range labels retain actual partial-period boundaries instead of extending hourly samples", () => {
  const data = [period(0.25, 0.5, 4), period(0.5, 1.25, 2)];
  data[0].conditions = { ...conditions, visibility: 200 };
  data[1].conditions = { ...conditions, visibility: 1200 };
  assert.deepEqual(timelineVisibilityLabels(data, "pl"), [
    { at: Date.parse(at(0.25)), until: Date.parse(at(0.5)), value: "200 m" },
    { at: Date.parse(at(0.5)), until: Date.parse(at(1.25)), value: "1,2 km" },
  ]);
});

test("a possible-weather fill reverse-walks the actual stepped base without diagonal closure", () => {
  const line = timelineRiskLines(
    [period(0, 1, 1, 4), period(1, 2, 2, 4), period(2, 3, 1, 4)],
    "arrival",
  ).possible[0];
  assert(line.floor);
  const polygon = [...line.points, ...[...line.floor].reverse()];
  for (let i = 1; i < polygon.length; i++)
    assert(
      polygon[i].at === polygon[i - 1].at ||
        polygon[i].level === polygon[i - 1].level,
    );
  assert.equal(
    timelineRiskLines([period(0, 1, null, 4)], "arrival").possible[0].floor,
    undefined,
  );
});
