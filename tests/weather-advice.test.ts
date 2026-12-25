import { test } from "node:test";
import assert from "node:assert/strict";
import { weatherAdvice } from "../src/lib/weather/advice";
import type {
  Assessment,
  Conditions,
  Level,
  Period,
  Scenario,
  Snapshot,
} from "../src/lib/weather/model";

const now = Date.parse("2026-12-25T12:00:00Z");
const minute = 60000;
const hour = 60 * minute;
const at = (offset = 0) => new Date(now + offset).toISOString();
const conditions = (weather: string[] = []): Conditions => ({
  visibility: 9999,
  ceiling: 3000,
  wind: { direction: 250, speed: 5, gust: null, variable: false },
  weather,
  temperature: 5,
  dewpoint: 2,
  rvr: [],
  cavok: false,
});
const assessment = (level: Level | null): Assessment => ({
  level,
  reasons: [],
  crosswind: null,
  basis: level === null ? "missing" : "visibility",
});
function scenario(level: Level | null, weather: string[] = []): Scenario {
  return {
    kind: "PROB30 TEMPO",
    probability: 30,
    conditions: conditions(weather),
    arrival: assessment(level),
    departure: assessment(level),
  };
}
function period(
  start: number,
  end: number,
  level: Level | null = 3,
  overrides: Partial<Period> = {},
): Period {
  return {
    start: at(start),
    end: at(end),
    source: "TAF",
    conditions: conditions(),
    arrival: assessment(level),
    departure: assessment(level),
    scenarios: [],
    ...overrides,
  };
}
function snapshot(
  forecast: Period[] = [],
  current: Level | null = 1,
): Snapshot {
  const fresh = () => ({
    state: "fresh" as const,
    fetchedAt: at(),
    detail: "fixture",
  });
  return {
    version: 2,
    generatedAt: at(),
    observed: { at: at(-5 * minute), raw: "EPKK", conditions: conditions() },
    history: [],
    forecast,
    current: { arrival: assessment(current), departure: assessment(current) },
    sources: {
      metar: fresh(),
      taf: fresh(),
      model: fresh(),
      ensemble: fresh(),
    },
    ensemble: [],
    taf: { raw: "TAF EPKK", issued: at(-hour), end: at(12 * hour) },
    fogSignal: null,
  };
}

test("a severe selected forecast takes priority over current and earlier upcoming weather", () => {
  const data = snapshot(
    [
      period(hour, 2 * hour),
      period(3 * hour, 4 * hour, 4, { conditions: conditions(["FG"]) }),
    ],
    3,
  );
  assert.deepEqual(weatherAdvice(data, "arrival", at(3.5 * hour), now), {
    timing: "selected",
    at: at(3.5 * hour),
    guide: "fog",
  });
});

test("mild, unknown, invalid and past selections fall through to fresh current weather", () => {
  for (const selected of [null, "invalid", at(-1), at(hour), at(2 * hour)]) {
    const data = snapshot(
      [
        period(hour, 2 * hour, 2),
        period(2 * hour, 3 * hour, null),
        period(4 * hour, 5 * hour),
      ],
      3,
    );
    data.observed!.conditions.weather = ["BR"];
    assert.deepEqual(weatherAdvice(data, "arrival", selected, now), {
      timing: "current",
      at: data.observed!.at,
      guide: "fog",
    });
  }
});

test("selected time includes now and 48 hours, with half-open period coverage", () => {
  for (const offset of [0, 48 * hour]) {
    const data = snapshot([
      period(offset, offset + hour, 3, { source: "model" }),
    ]);
    assert.equal(
      weatherAdvice(data, "arrival", at(offset), now)?.timing,
      "selected",
    );
    assert.equal(
      weatherAdvice(data, "arrival", at(offset + hour), now)?.timing ?? null,
      offset === 0 ? "upcoming" : null,
    );
  }
  for (const offset of [-1, 48 * hour + 1]) {
    const data = snapshot([
      period(offset, offset + hour, 3, { source: "model" }),
    ]);
    assert.equal(
      weatherAdvice(data, "arrival", at(offset), now)?.timing ?? null,
      offset < 0 ? "upcoming" : null,
    );
  }
});

test("upcoming advice finds the earliest severe future start without reordering the forecast", () => {
  const data = snapshot([
    period(5 * hour, 6 * hour),
    period(2 * hour, 3 * hour),
    period(hour, 2 * hour, 2),
    period(3 * hour, 4 * hour, null),
  ]);
  const before = structuredClone(data);
  assert.deepEqual(weatherAdvice(data, "arrival", null, now), {
    timing: "upcoming",
    at: at(2 * hour),
    guide: "delay",
  });
  assert.deepEqual(data, before);
});

test("the upcoming window includes current forecast intervals and exactly six hours", () => {
  assert.deepEqual(
    weatherAdvice(snapshot([period(0, hour)]), "arrival", null, now),
    {
      timing: "upcoming",
      at: at(),
      guide: "delay",
    },
  );
  assert.equal(
    weatherAdvice(
      snapshot([period(6 * hour + 1, 7 * hour)]),
      "arrival",
      null,
      now,
    ),
    null,
  );
  assert.deepEqual(
    weatherAdvice(snapshot([period(6 * hour, 7 * hour)]), "arrival", null, now),
    {
      timing: "upcoming",
      at: at(6 * hour),
      guide: "delay",
    },
  );
});

test("an ongoing severe TAF still offers forecast guidance with missing METAR and a later mild selection", () => {
  const data = snapshot(
    [
      period(2 * hour, 3 * hour, 1),
      period(-hour, hour, 4, { conditions: conditions(["FG"]) }),
    ],
    null,
  );
  data.observed = null;
  data.sources.metar.state = "missing";
  assert.deepEqual(weatherAdvice(data, "arrival", at(2.5 * hour), now), {
    timing: "upcoming",
    at: at(),
    guide: "fog",
  });
  data.forecast[1].end = at();
  assert.equal(weatherAdvice(data, "arrival", at(2.5 * hour), now), null);
});

test("invalid, reversed, empty and expired periods cannot produce advice", () => {
  const invalid = [
    period(hour, 2 * hour, 4, { start: "invalid" }),
    period(hour, 2 * hour, 4, { end: "invalid" }),
    period(hour, hour),
    period(2 * hour, hour),
    period(-hour, 0),
  ];
  assert.equal(
    weatherAdvice(snapshot(invalid), "arrival", at(hour), now),
    null,
  );
  assert.equal(
    weatherAdvice(
      snapshot([...invalid, period(3 * hour, 4 * hour)]),
      "arrival",
      null,
      now,
    )?.at,
    at(3 * hour),
  );
});

test("METAR observation and fetch ages include 90 and 10 minutes respectively", () => {
  for (const age of [0, 90 * minute]) {
    const data = snapshot([], 3);
    data.observed!.at = at(-age);
    data.sources.metar.fetchedAt = at(-10 * minute);
    assert.equal(weatherAdvice(data, "arrival", null, now)?.timing, "current");
  }
  const invalid: ((data: Snapshot) => void)[] = [
    (data) => {
      data.observed = null;
    },
    (data) => {
      data.observed!.at = at(-90 * minute - 1);
    },
    (data) => {
      data.observed!.at = at(1);
    },
    (data) => {
      data.observed!.at = "invalid";
    },
    (data) => {
      data.sources.metar.fetchedAt = at(-10 * minute - 1);
    },
    (data) => {
      data.sources.metar.fetchedAt = at(1);
    },
    (data) => {
      data.sources.metar.fetchedAt = "invalid";
    },
    (data) => {
      data.sources.metar.fetchedAt = null;
    },
  ];
  for (const change of invalid) {
    const data = snapshot([], 3);
    change(data);
    assert.equal(weatherAdvice(data, "arrival", null, now), null);
  }
});

test("TAF requires fresh fetch, a nonfuture issue within 12 hours and unexpired metadata", () => {
  const boundary = snapshot([period(hour, 2 * hour)]);
  boundary.sources.taf.fetchedAt = at(-30 * minute);
  boundary.taf!.issued = at(-12 * hour);
  assert.equal(
    weatherAdvice(boundary, "arrival", at(hour), now)?.timing,
    "selected",
  );
  const invalid: ((data: Snapshot) => void)[] = [
    (data) => {
      data.sources.taf.fetchedAt = at(-30 * minute - 1);
    },
    (data) => {
      data.sources.taf.fetchedAt = at(1);
    },
    (data) => {
      data.sources.taf.fetchedAt = null;
    },
    (data) => {
      data.sources.taf.fetchedAt = "invalid";
    },
    (data) => {
      data.taf = null;
    },
    (data) => {
      data.taf!.issued = at(-12 * hour - 1);
    },
    (data) => {
      data.taf!.issued = at(1);
    },
    (data) => {
      data.taf!.issued = "invalid";
    },
    (data) => {
      data.taf!.end = at();
    },
    (data) => {
      data.taf!.end = at(-1);
    },
    (data) => {
      data.taf!.end = "invalid";
    },
  ];
  for (const change of invalid) {
    const data = snapshot([period(hour, 2 * hour)]);
    change(data);
    assert.equal(weatherAdvice(data, "arrival", at(hour), now), null);
  }
});

test("TAF coverage is checked at the candidate, allowing a longer period but not its unsupported times", () => {
  const data = snapshot([period(hour, 4 * hour)]);
  data.taf!.end = at(2 * hour);
  assert.equal(
    weatherAdvice(data, "arrival", at(1.5 * hour), now)?.timing,
    "selected",
  );
  assert.deepEqual(weatherAdvice(data, "arrival", at(2 * hour), now), {
    timing: "upcoming",
    at: at(hour),
    guide: "delay",
  });
  data.forecast[0].start = at(2 * hour);
  assert.equal(weatherAdvice(data, "arrival", at(2 * hour), now), null);
});

test("model fetches must be younger than 60 minutes, independently of TAF metadata", () => {
  for (const age of [0, hour - 1]) {
    const data = snapshot([period(hour, 2 * hour, 3, { source: "model" })]);
    data.sources.model.fetchedAt = at(-age);
    data.taf = null;
    assert.equal(
      weatherAdvice(data, "arrival", at(hour), now)?.timing,
      "selected",
    );
  }
  for (const fetchedAt of [at(-hour), at(-hour - 1), at(1), "invalid", null]) {
    const data = snapshot([period(hour, 2 * hour, 3, { source: "model" })]);
    data.sources.model.fetchedAt = fetchedAt;
    assert.equal(weatherAdvice(data, "arrival", at(hour), now), null);
  }
});

test("stale, missing and disabled source states never qualify despite recent timestamps", () => {
  for (const state of ["stale", "missing", "disabled"] as const) {
    const current = snapshot([], 3);
    current.sources.metar.state = state;
    assert.equal(weatherAdvice(current, "arrival", null, now), null);
    for (const source of ["TAF", "model"] as const) {
      const data = snapshot([period(hour, 2 * hour, 3, { source })]);
      data.sources[source === "TAF" ? "taf" : "model"].state = state;
      assert.equal(weatherAdvice(data, "arrival", at(hour), now), null);
    }
  }
});

test("severe low-probability alternatives follow the hero and the selected operation", () => {
  const fog = scenario(4, ["FG"]);
  fog.departure = assessment(2);
  const data = snapshot([period(hour, 2 * hour, 1, { scenarios: [fog] })]);
  assert.deepEqual(weatherAdvice(data, "arrival", at(hour), now), {
    timing: "selected",
    at: at(hour),
    guide: "fog",
  });
  assert.equal(weatherAdvice(data, "departure", at(hour), now), null);
  data.forecast[0].arrival = assessment(null);
  assert.equal(weatherAdvice(data, "arrival", at(hour), now), null);
  data.forecast[0].arrival = assessment(1);
  data.forecast[0].scenarios = [scenario(null, ["FG"])];
  assert.equal(weatherAdvice(data, "arrival", at(hour), now), null);
});

test("fog guidance requires explicit fog or mist in an operation-severe condition", () => {
  for (const code of ["FG", "BR", "FZFG", "BCFG", "MIFG", "VCFG"]) {
    const data = snapshot([
      period(hour, 2 * hour, 3, { conditions: conditions([code]) }),
    ]);
    assert.equal(weatherAdvice(data, "arrival", at(hour), now)?.guide, "fog");
  }
  const data = snapshot([
    period(hour, 2 * hour, 3, {
      conditions: { ...conditions(), visibility: 300 },
      scenarios: [scenario(2, ["FG"])],
    }),
  ]);
  assert.equal(weatherAdvice(data, "arrival", at(hour), now)?.guide, "delay");
  data.forecast[0].conditions.weather = ["FG"];
  data.forecast[0].arrival = assessment(1);
  data.forecast[0].scenarios = [scenario(3, ["TSRA"])];
  assert.equal(weatherAdvice(data, "arrival", at(hour), now)?.guide, "delay");
  data.forecast[0].scenarios[0].conditions.weather = ["FG"];
  data.forecast[0].scenarios[0].arrival = assessment(2);
  data.forecast[0].arrival = assessment(3);
  data.forecast[0].conditions.weather = [];
  assert.equal(weatherAdvice(data, "arrival", at(hour), now)?.guide, "delay");
});

test("current severity is operation-specific and stale selections still allow independent sources", () => {
  const data = snapshot(
    [
      period(3 * hour, 4 * hour, 4, { source: "model" }),
      period(hour, 2 * hour, 3, { conditions: conditions(["FG"]) }),
    ],
    3,
  );
  data.sources.model.state = "stale";
  data.current.departure = assessment(2);
  assert.equal(
    weatherAdvice(data, "arrival", at(3 * hour), now)?.timing,
    "current",
  );
  assert.equal(
    weatherAdvice(data, "departure", at(3 * hour), now)?.timing,
    "upcoming",
  );
  data.sources.metar.state = "stale";
  assert.equal(
    weatherAdvice(data, "arrival", at(3 * hour), now)?.timing,
    "upcoming",
  );
});

test("unknown or mild weather and an invalid clock do not become disruption claims", () => {
  for (const level of [1, 2, null] as const) {
    const data = snapshot([period(hour, 2 * hour, level)], level);
    data.fogSignal = "increasing";
    data.observed!.conditions.weather = ["FG"];
    assert.equal(weatherAdvice(data, "arrival", at(hour), now), null);
  }
  for (const clock of [NaN, Infinity, -Infinity, 1e16])
    assert.equal(weatherAdvice(snapshot([], 4), "arrival", null, clock), null);
  const result = weatherAdvice(snapshot([], 3), "arrival", null, now);
  assert.deepEqual(result, {
    timing: "current",
    at: at(-5 * minute),
    guide: "delay",
  });
  assert.deepEqual(Object.keys(result!), ["timing", "at", "guide"]);
});

test("advice never mutates input conditions, scenarios, statuses or forecast order", () => {
  const data = snapshot([
    period(3 * hour, 4 * hour),
    period(hour, 2 * hour, 1, { scenarios: [scenario(4, ["FG"])] }),
  ]);
  const before = structuredClone(data);
  function freeze(value: unknown) {
    if (value && typeof value === "object") {
      Object.freeze(value);
      for (const child of Object.values(value)) freeze(child);
    }
  }
  freeze(data);
  assert.equal(weatherAdvice(data, "arrival", null, now)?.at, at(hour));
  assert.equal(
    weatherAdvice(data, "arrival", at(hour), now)?.timing,
    "selected",
  );
  assert.deepEqual(data, before);
});
