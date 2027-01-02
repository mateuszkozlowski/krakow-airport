import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { parseMosmix } from "../src/lib/weather/mosmix";
import { archiveMosmix } from "../src/lib/weather/mosmix-archive";
import {
  comparisonRecord,
  evaluateMosmix,
  explicitTafProbability,
  type ComparisonRecord,
  type MosmixArchive,
} from "../src/lib/weather/mosmix-comparison";
import {
  observation,
  parseTaf,
  forecastPeriods,
} from "../src/lib/weather/parse";
import { assess } from "../src/lib/weather/engine";
import { runCollection } from "../src/lib/weather/collect-run";
import type { Snapshot } from "../src/lib/weather/model";

const stamp = (h: number, minute = 0) =>
  new Date(Date.UTC(2026, 9, 6, h, minute)).toISOString();
function sample(): Snapshot {
  const metar = observation(
    "EPKK 060000Z 08003KT 2000 BR BKN004 04/03 Q1015",
    stamp(0),
  );
  const taf = parseTaf(
    "TAF EPKK 052300Z 0600/0700 08003KT 2000 BR BKN004 PROB40 0604/0605 0300 FG BKN001",
    "2026-10-05T23:00:00Z",
  );
  const source = {
    state: "fresh" as const,
    fetchedAt: stamp(0, 5),
    detail: "test",
  };
  return {
    version: 2,
    generatedAt: stamp(0, 5),
    observed: metar,
    history: [metar],
    forecast: forecastPeriods(taf, new Date(stamp(0, 5))),
    current: {
      arrival: assess(metar.conditions, "arrival"),
      departure: assess(metar.conditions, "departure"),
    },
    sources: { metar: source, taf: source, model: source, ensemble: source },
    taf: {
      issued: taf.issued.toISOString(),
      end: taf.end.toISOString(),
      raw: "test",
    },
    ensemble: [],
    fogSignal: null,
  };
}

test("MOSMIX preserves raw 48-hour values and original acquisition and issue times", () => {
  const kml = readFileSync(
    new URL("./fixtures/mosmix-12566.kml", import.meta.url),
    "latin1",
  );
  const data = parseMosmix(kml);
  const fetched = Date.parse(data.time[0]) + 5 * 60000;
  data.values.VV10![1] = 37.6;
  data.values.VV![1] = 542.3;
  data.values.wwM = data.time.map(() => 62.4);
  data.values.Nl = data.time.map(() => 73.2);
  data.values.RRS1c![1] = 0.62;
  const result = archiveMosmix(data, fetched, fetched);
  assert.equal(result.issued, data.issued);
  assert.equal(result.fetchedAt, new Date(fetched).toISOString());
  assert.equal(result.time.length, 48);
  assert.equal(result.values.VV10[0], 37.6);
  assert.equal(result.values.VV[0], 542.3);
  assert.equal(result.values.wwM[0], 62.4);
  assert.equal(result.values.Nl[0], 73.2);
  assert.equal(result.values.RRS1c[0], 0.62);
  assert.deepEqual(Object.keys(result.values), [
    "VV",
    "VV10",
    "wwM",
    "N05",
    "Nl",
    "TTT",
    "Td",
    "FF",
    "DD",
    "RRS1c",
    "ww",
  ]);
  assert.throws(() => archiveMosmix(data, fetched + 1, fetched));
});

test("only an explicit and unambiguous TAF probability is numeric", () => {
  const s = sample(),
    period = s.forecast.find((p) => p.start <= stamp(4) && p.end > stamp(4))!;
  assert.equal(explicitTafProbability(period), 0.4);
  assert.equal(explicitTafProbability({ ...period, scenarios: [] }), null);
  assert.equal(
    explicitTafProbability({
      ...period,
      scenarios: [{ ...period.scenarios[0], probability: null }],
    }),
    null,
  );
  assert.equal(
    explicitTafProbability({
      ...period,
      scenarios: [...period.scenarios, period.scenarios[0]],
    }),
    null,
  );
  assert.equal(
    comparisonRecord(s, stamp(0, 5)).forecasts.find((f) => f.lead === 3)?.taf,
    0.4,
  );
  assert.equal(
    comparisonRecord(s, stamp(0, 5)).forecasts.find((f) => f.lead === 6)?.taf,
    null,
  );
});

test("TAF snow alternatives are categorical, including PROB, with unknown kept unknown", () => {
  const s = sample(), period = s.forecast.find((p) => p.start <= stamp(4) && p.end > stamp(4))!;
  period.conditions.weather = [];
  period.scenarios[0].conditions.weather = ["-SN"];
  const forecast = comparisonRecord(s, stamp(0, 5)).forecasts.find((f) => f.lead === 3)!;
  assert.equal(forecast.tafSnowPrevailing, false); assert.equal(forecast.tafSnowAny, true);
  period.scenarios[0].conditions.weather = ["BLSN"];
  assert.equal(comparisonRecord(s, stamp(0, 5)).forecasts.find((f) => f.lead === 3)!.tafSnowAny, null);
});

test("a collection exactly on the hour still starts before the forecast lead", () => {
  const snapshot = sample();
  snapshot.sources.metar.fetchedAt = stamp(0);
  snapshot.sources.taf.fetchedAt = stamp(0);
  const row = comparisonRecord(snapshot, stamp(0));
  assert.equal(row.forecasts.find((f) => f.lead === 3)?.target, stamp(4));
});

test("paired scoring excludes hindsight, missing TAF and missing observations; it separates fog episodes", () => {
  const start = sample();
  const row = comparisonRecord(start, stamp(0, 5));
  const run: MosmixArchive = {
    issued: "2026-10-05T23:00:00.000Z",
    fetchedAt: stamp(0, 2),
    recordedAt: stamp(0, 3),
    time: [stamp(4)],
    values: { VV10: [70] },
  };
  const low = observation(
    "EPKK 060400Z 08003KT 0800 BR BKN004 04/03 Q1015",
    stamp(4),
  );
  const lateRun = { ...run, recordedAt: stamp(1, 1), values: { VV10: [0] } };
  const q = evaluateMosmix([row], [lateRun, run], [low], Date.parse(stamp(5)));
  const three = q.horizons[0];
  assert.equal(q.thresholdMetres, 1000);
  assert.equal(three.pairedHours, 1);
  assert.equal(three.mosmix.hits, 1);
  assert.ok(Math.abs(three.mosmix.brier! - 0.09) < 1e-12);
  assert.equal(three.taf.misses, 1);
  assert.equal(three.persistence.misses, 1);
  assert.equal(three.fogEpisodes, 1);
  const missing: ComparisonRecord = {
    ...row,
    forecasts: row.forecasts.map((f) => ({ ...f, taf: null })),
  };
  const m = evaluateMosmix([missing], [run], [low], Date.parse(stamp(5)))
    .horizons[0];
  assert.equal(m.missingNumericTaf, 1);
  assert.equal(m.pairedHours, 0);
  assert.equal(m.taf.brier, null);
  assert.equal(
    evaluateMosmix([row], [lateRun], [low], Date.parse(stamp(5))).horizons[0]
      .pairedHours,
    0,
  );
  const atCutoff = { ...run, recordedAt: stamp(1), fetchedAt: stamp(1) };
  assert.equal(
    evaluateMosmix([row], [atCutoff], [low], Date.parse(stamp(5))).horizons[0]
      .pairedHours,
    0,
  );
  assert.equal(
    evaluateMosmix([row], [run], [], Date.parse(stamp(5))).horizons[0]
      .pairedHours,
    0,
  );
  const future = { ...row, recordedAt: stamp(1, 1) };
  assert.equal(
    evaluateMosmix([future], [run], [low], Date.parse(stamp(5))).horizons[0]
      .pairedHours,
    0,
  );
  const rows = [0, 1, 2, 3].map((i) => ({
    ...row,
    recordedAt: stamp(i, 5),
    observedAt: stamp(i),
    tafFetchedAt: stamp(i, 5),
    forecasts: [{ lead: 3 as const, target: stamp(i + 4), taf: 0.4 }],
  }));
  const multiRun = {
    ...run,
    time: [4, 5, 6, 7].map((h) => stamp(h)),
    values: { VV10: [70, 70, 70, 70] },
  };
  const outcomes = ["0800", "0800", "2000", "0800"].map((v, i) =>
    observation(
      `EPKK 060400Z 08003KT ${v} BR BKN004 04/03 Q1015`,
      stamp(i + 4),
    ),
  );
  const episodes = evaluateMosmix(
    rows,
    [multiRun],
    outcomes,
    Date.parse(stamp(9)),
  ).horizons[0];
  assert.equal(episodes.pairedHours, 4);
  assert.equal(episodes.fogEpisodes, 2);
  const allHours = evaluateMosmix(
    rows,
    [multiRun],
    outcomes,
    Date.parse(stamp(9)),
  );
  assert.equal(allHours.observedHours, 4);
  assert.equal(allHours.observedFogEpisodes, 2);
});

test("a MOSMIX failure cannot stop aviation history, notifications or publication", async () => {
  const calls: string[] = [];
  const response = await runCollection({
    getWeather: async (options) => { assert.deepEqual(options, { refreshMetar: true }); return sample(); },
    collect: async () => {
      calls.push("history");
    },
    archiveAviation: async () => {
      calls.push("aviation");
    },
    collectFogV2: async () => {
      calls.push("fog-v2");
      throw Error("research unavailable");
    },
    collectMosmix: async () => {
      calls.push("mosmix");
      throw Error("storage unavailable");
    },
    sendNotifications: async () => {
      calls.push("push");
      return { sent: 0, failed: 0, disabled: true, deferred: 0 };
    },
    publishWeather: async () => {
      calls.push("post");
      return { enabled: false, published: false };
    },
  });
  assert.equal(response.status, 200);
  assert.deepEqual((await response.json()).fogV2.failed, ["fog-v2"]);
  assert.deepEqual(calls, ["history", "mosmix", "aviation", "fog-v2", "push", "post"]);
});

test("all four horizons score the same target using only forecasts available at their cutoff", () => {
  const target = stamp(24);
  const low = observation(
    "EPKK 070000Z 08003KT 0500 FG BKN004 04/03 Q1015",
    target,
  );
  const leads = [3, 6, 12, 24] as const;
  const base = Date.parse(target);
  const records = leads.map((lead) => {
    const received = base - lead * 3600000 - 5 * 60000;
    return {
      recordedAt: new Date(received).toISOString(),
      observedAt: new Date(received - 5 * 60000).toISOString(),
      observedVisibility: 500,
      tafIssueAt: new Date(received - 3600000).toISOString(),
      tafFetchedAt: new Date(received - 60000).toISOString(),
      forecasts: [{ lead, target, taf: 0.4 }],
    };
  });
  const run: MosmixArchive = {
    issued: new Date(base - 26 * 3600000).toISOString(),
    fetchedAt: new Date(base - 25 * 3600000).toISOString(),
    recordedAt: new Date(base - 25 * 3600000).toISOString(),
    time: [target],
    values: { VV10: [60] },
  };
  const result = evaluateMosmix(records, [run], [low], base + 3600000);
  assert.deepEqual(
    result.horizons.map((x) => x.pairedHours),
    [1, 1, 1, 1],
  );
  for (const x of result.horizons) {
    assert.equal(x.mosmix.samples, x.taf.samples);
    assert.equal(x.taf.samples, x.persistence.samples);
    assert.equal(x.persistence.hits, 1);
  }
});

test("failure of aviation archive does not block the collector or notifications", async () => {
  const calls: string[] = [];
  const response = await runCollection({
    getWeather: async (options) => { assert.deepEqual(options, { refreshMetar: true }); return sample(); },
    collect: async () => {
      calls.push("history");
    },
    collectFogV2: async () => {
      calls.push("fog-v2");
      throw Error("research unavailable");
    },
    collectMosmix: async () => {
      calls.push("mosmix");
    },
    archiveAviation: async () => {
      calls.push("aviation");
      throw Error("unavailable");
    },
    sendNotifications: async () => {
      calls.push("push");
      return { sent: 0, failed: 0, disabled: true, deferred: 0 };
    },
    publishWeather: async () => {
      calls.push("post");
      return { enabled: false, published: false };
    },
  });
  assert.equal(response.status, 200);
  assert.deepEqual((await response.json()).fogV2.failed, ["fog-v2"]);
  assert.deepEqual(calls, ["history", "mosmix", "aviation", "fog-v2", "push", "post"]);
});

test("ICON research failure happens after notifications and cannot stop them", async () => {
  const calls: string[] = [];
  const response = await runCollection({
    getWeather: async () => sample(), collect: async () => {},
    collectMosmix: async () => {}, archiveAviation: async () => {},
    collectFogV2: async () => ({ predictions: 0, missing: [], failed: [] }),
    sendNotifications: async () => { calls.push("push"); return { sent: 0, failed: 0, disabled: true, deferred: 0 }; },
    publishWeather: async () => { calls.push("post"); return { enabled: false, published: false }; },
    collectIconEu: async () => { calls.push("icon"); throw Error("fixture unavailable"); },
  });
  assert.equal(response.status, 200);
  assert.deepEqual(calls, ["push", "post", "icon"]);
});

test("ICON research is skipped when the collector lacks safe remaining time", async () => {
  const realNow = Date.now, start = realNow();
  const calls: string[] = [];
  Date.now = () => start;
  try {
    const response = await runCollection({
      getWeather: async () => sample(), collect: async () => {},
      collectMosmix: async () => {}, archiveAviation: async () => {},
      collectFogV2: async () => ({ predictions: 0, missing: [], failed: [] }),
      sendNotifications: async () => { calls.push("push"); Date.now = () => start + 30000; return { sent: 0, failed: 0, disabled: true, deferred: 0 }; },
      publishWeather: async () => { calls.push("post"); return { enabled: false, published: false }; },
      collectIconEu: async () => { calls.push("icon"); return { status: "saved", issued: "test" }; },
    });
    assert.equal(response.status, 200); assert.deepEqual(calls, ["push", "post"]);
  } finally { Date.now = realNow; }
});
