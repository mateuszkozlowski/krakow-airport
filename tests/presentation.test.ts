import { test } from "node:test";
import assert from "node:assert/strict";
import {
  runwayVisibility,
  runwayTrend,
  scenarioDescription,
  windDescription,
  windSpeed,
  weatherSymbol,
  assessmentOutlook,
  flightOutlook,
  visibilityText,
} from "../src/lib/weather/presentation";
import { observation } from "../src/lib/weather/parse";
import { assess } from "../src/lib/weather/engine";
import {
  possibleWorsening,
  timelineSegments,
  timelineReadings,
} from "../src/lib/weather/timeline";
import type { Period } from "../src/lib/weather/model";

test("headlines distinguish departure from arrival without asserting a flight status", () => {
  assert.equal(assessmentOutlook({ level: 4 }, "pl", "arrival").message, "Pogoda może uniemożliwić lądowanie.");
  assert.equal(assessmentOutlook({ level: 4 }, "pl", "departure").message, "Pogoda może uniemożliwić start.");
  assert.equal(assessmentOutlook({ level: 4 }, "en", "arrival").message, "Weather may prevent landings.");
  assert.equal(assessmentOutlook({ level: 4 }, "en", "departure").message, "Weather may prevent take-offs.");
  assert.equal(assessmentOutlook({ level: 2 }, "pl", "arrival").message, "Możliwe opóźnienia przylotów.");
  assert.equal(assessmentOutlook({ level: 2 }, "pl", "departure").message, "Możliwe opóźnienia odlotów.");
});

test("passenger wind units convert knots once and describe the direction the wind comes from", () => {
  assert.equal(windSpeed(10), "19 km/h");
  assert.equal(
    windDescription(
      { direction: 360, speed: 10, gust: null, variable: false },
      "pl",
    ),
    "Z północy",
  );
  assert.equal(
    windDescription(
      { direction: 90, speed: 10, gust: null, variable: false },
      "en",
    ),
    "From the east",
  );
  assert.equal(
    windDescription(
      {
        direction: 90,
        from: 70,
        to: 130,
        speed: 10,
        gust: null,
        variable: false,
      },
      "pl",
    ),
    "Zmienny kierunek",
  );
  assert.equal(windDescription(null, "en"), "Not reported");
});
test("runway visibility retains lower/upper bounds and translates trends", () => {
  assert.equal(
    runwayVisibility(
      {
        runway: "07",
        min: 600,
        max: 1200,
        minQualifier: "M",
        maxQualifier: "P",
        trend: "U",
      },
      "pl",
    ),
    "poniżej 600 – ponad 1200 m",
  );
  assert.equal(runwayTrend("D", "en"), "Worsening");
  assert.equal(runwayTrend(null, "pl"), "");
});
test("temporary and transition forecasts do not invent a numeric probability", () => {
  assert.equal(
    scenarioDescription({ kind: "TEMPO", probability: null }, "pl"),
    "Okresowe zmiany pogody",
  );
  assert.equal(
    scenarioDescription({ kind: "BECMG", probability: null }, "en"),
    "Gradual change",
  );
  assert.equal(
    scenarioDescription({ kind: "TEMPO", probability: 40 }, "en"),
    "40% chance of these conditions at times",
  );
});

test("timeline weather distinguishes poor visibility from an explicit fog report", () => {
  const c = observation(
    "EPKK 060000Z 00000KT 0400 NSC 02/01 Q1013",
    "2026-10-06T00:00:00Z",
  ).conditions;
  assert.equal(weatherSymbol(c).key, "limited");
  c.weather = ["FG"];
  assert.equal(weatherSymbol(c).key, "fog");
});

test("timeline preserves base risk, uncertain scenarios and missing hours", () => {
  const conditions = observation(
    "EPKK 060000Z 00000KT CAVOK 02/01 Q1013",
    "2026-10-06T00:00:00Z",
  ).conditions;
  const base: Period = {
    start: "2026-10-06T00:00:00Z",
    end: "2026-10-06T01:00:00Z",
    conditions,
    source: "TAF",
    arrival: assess(conditions, "arrival"),
    departure: assess(conditions, "departure"),
    scenarios: [],
  };
  assert.equal(possibleWorsening(base, "arrival"), undefined);
  const fog = { ...conditions, visibility: 300, cavok: false, weather: ["FG"] };
  base.scenarios.push({
    kind: "TEMPO",
    probability: 40,
    conditions: fog,
    arrival: assess(fog, "arrival"),
    departure: assess(fog, "departure"),
  });
  assert.equal(possibleWorsening(base, "arrival"), 4);
  assert.equal(base.arrival.level, 1);
  base.scenarios = [
    {
      kind: "TEMPO",
      probability: null,
      conditions,
      arrival: assess(null, "arrival"),
      departure: assess(null, "departure"),
    },
  ];
  assert.equal(possibleWorsening(base, "arrival"), null);
  const later = {
    ...base,
    start: "2026-10-06T03:00:00Z",
    end: "2026-10-06T04:00:00Z",
  };
  const segments = timelineSegments([later, base]);
  assert.equal(segments.length, 3);
  assert.equal(segments[1].period, null);
  assert.equal(segments[1].start, base.end);
  assert.equal(segments[1].end, later.start);
});

test("a severe alternative or missing forecast cannot produce a reassuring flight outlook", () => {
  const conditions = observation(
    "EPKK 060000Z 00000KT CAVOK 02/01 Q1013",
    "2026-10-06T00:00:00Z",
  ).conditions;
  const base: Period = {
    start: "2026-10-06T00:00:00Z",
    end: "2026-10-06T01:00:00Z",
    conditions,
    source: "TAF",
    arrival: assess(conditions, "arrival"),
    departure: assess(conditions, "departure"),
    scenarios: [],
  };
  assert.equal(flightOutlook(base, "arrival", "pl").level, 1);
  const fog = { ...conditions, visibility: 300, cavok: false, weather: ["FG"] };
  base.scenarios.push({
    kind: "PROB40",
    probability: 40,
    conditions: fog,
    arrival: assess(fog, "arrival"),
    departure: assess(fog, "departure"),
  });
  assert.equal(flightOutlook(base, "arrival", "pl").level, 4);
  assert(flightOutlook(base, "arrival", "pl").message.includes("może"));
  assert.equal(
    base.arrival.level,
    1,
    "presentation must preserve the base assessment",
  );
  base.scenarios[0].arrival = assess(null, "arrival");
  assert.equal(flightOutlook(base, "arrival", "en").level, null);
  assert.equal(flightOutlook(null, "departure", "en").level, null);
});

test("hour readings preserve partial hours, missing data, and repeated local hours without filling them", () => {
  const conditions = observation(
    "EPKK 060000Z 00000KT CAVOK 02/01 Q1013",
    "2026-10-06T00:00:00Z",
  ).conditions;
  const base: Period = {
    start: "2026-10-25T00:15:00Z",
    end: "2026-10-25T00:45:00Z",
    conditions,
    source: "TAF",
    arrival: assess(conditions, "arrival"),
    departure: assess(conditions, "departure"),
    scenarios: [],
  };
  const readings = timelineReadings([
    base,
    { ...base, start: "2026-10-25T02:00:00Z", end: "2026-10-25T03:00:00Z" },
  ]);
  assert.equal(readings[0].at, Date.parse(base.start));
  assert.equal(readings[1].at, Date.parse("2026-10-25T01:00:00Z"));
  assert.equal(readings[1].period, null);
  assert.equal(readings[2].period?.start, "2026-10-25T02:00:00Z");
  assert.equal(
    new Set(readings.map((reading) => reading.at)).size,
    readings.length,
  );
  assert.equal(visibilityText(null, "pl"), "—");
  assert.equal(visibilityText(0, "pl"), "<50 m");
  assert.equal(visibilityText(300, "pl"), "300 m");
  assert.equal(visibilityText(1500, "pl"), "1,5 km");
  assert.equal(visibilityText(9999, "en"), "≥10 km");
});
