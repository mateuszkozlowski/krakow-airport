import { test } from "node:test";
import assert from "node:assert/strict";
import { aviationReceipts } from "../src/lib/weather/aviation-archive";
import { forecastDiagnostics } from "../src/lib/weather/forecast-diagnostics";
import type {
  ComparisonRecord,
  MosmixArchive,
} from "../src/lib/weather/mosmix-comparison";
import {
  observation,
  parseTaf,
  forecastPeriods,
} from "../src/lib/weather/parse";
import { assess } from "../src/lib/weather/engine";
import type { Snapshot } from "../src/lib/weather/model";

const stamp = (h: number, m = 0) =>
  new Date(Date.UTC(2026, 9, 6, h, m)).toISOString();
function snapshot(): Snapshot {
  const metar = observation(
    "EPKK 060000Z 08003KT 2000 BR BKN004 04/03 Q1015",
    stamp(0),
  );
  const taf = parseTaf(
    "TAF EPKK 052300Z 0600/0700 08003KT 2000 BR BKN004 TEMPO 0604/0605 0300 FG BKN001",
    "2026-10-05T23:00:00Z",
  );
  const src = {
    state: "fresh" as const,
    fetchedAt: stamp(0, 5),
    detail: "provider",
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
    sources: { metar: src, taf: src, model: src, ensemble: src },
    taf: {
      issued: taf.issued.toISOString(),
      end: taf.end.toISOString(),
      raw: "TAF EPKK 052300Z 0600/0700 08003KT 2000 BR BKN004 TEMPO 0604/0605 0300 FG BKN001",
    },
    ensemble: [],
    fogSignal: null,
  };
}

test("aviation archive only records genuinely received fresh observations and TAF", () => {
  const s = snapshot();
  const reports = aviationReceipts(s, stamp(0, 6));
  assert.deepEqual(
    reports.map((r) => r.kind),
    ["metar", "taf"],
  );
  assert.equal(reports[1].receipt.raw, s.taf!.raw);
  assert.equal(reports[1].receipt.fetchedAt, stamp(0, 5));
  assert.equal(reports[1].receipt.recordedAt, stamp(0, 6));
  s.sources.taf = { ...s.sources.taf, state: "stale" };
  assert.deepEqual(
    aviationReceipts(s, stamp(0, 6)).map((r) => r.kind),
    ["metar"],
  );
  assert.equal(
    aviationReceipts(s, stamp(0, 4)).length,
    0,
    "future fetches cannot be backdated",
  );
});

test("collector recovers recent METARs with their real later receipt time", () => {
  const s = snapshot();
  const older = observation("EPKK 052330Z 08003KT 2000 BR BKN004 04/03 Q1015", "2026-10-05T23:30:00.000Z");
  const delayed = observation("EPKK 050000Z 08003KT 2000 BR BKN004 04/03 Q1015", "2026-10-05T00:00:00.000Z");
  const tooOld = observation("EPKK 041700Z 08003KT 2000 BR BKN004 04/03 Q1015", "2026-10-04T17:00:00.000Z");
  const future = observation("EPKK 060030Z 08003KT 2000 BR BKN004 04/03 Q1015", stamp(0, 30));
  s.history = [s.observed!, older, older, delayed, tooOld, future];
  const rows = aviationReceipts(s, stamp(0, 6));
  const metars = rows.filter((r) => r.kind === "metar");
  assert.equal(metars.length, 3);
  assert.equal(metars[2].receipt.issuedAt, delayed.at);
  assert.equal(metars[2].receipt.recordedAt, stamp(0, 6));
  assert.equal(metars[2].receipt.discoveredViaHistory, true);
  assert.equal(metars[1].receipt.issuedAt, older.at);
  assert.equal(metars[1].receipt.fetchedAt, stamp(0, 5));
  assert.equal(metars[1].receipt.recordedAt, stamp(0, 6));
  assert.equal(metars[1].receipt.discoveredViaHistory, true);
  assert.equal(metars[0].receipt.discoveredViaHistory, undefined);
  assert.equal(aviationReceipts(s, stamp(0, 4)).length, 0);
});

test("independent calibration works without numeric TAF and categorical comparisons share hours", () => {
  const target = stamp(4),
    now = Date.parse(stamp(5));
  const row: ComparisonRecord = {
    recordedAt: stamp(0, 5),
    observedAt: stamp(0),
    observedVisibility: 3000,
    tafIssueAt: "2026-10-05T23:00:00.000Z",
    tafFetchedAt: stamp(0, 5),
    forecasts: [
      { lead: 3, target, taf: null, tafPrevailing: false, tafAny: true },
    ],
  };
  const run: MosmixArchive = {
    issued: "2026-10-05T23:00:00.000Z",
    fetchedAt: stamp(0, 3),
    recordedAt: stamp(0, 3),
    time: [target],
    values: { VV10: [70] },
  };
  const previous = observation(
    "EPKK 060300Z 08003KT 2000 BR BKN004 04/03 Q1015",
    stamp(3),
  );
  const observed = observation(
    "EPKK 060400Z 08003KT 0800 FG BKN004 04/03 Q1015",
    target,
  );
  const result = forecastDiagnostics([row], [run], [previous, observed], now)
    .horizons[0];
  assert.equal(result.all.samples, 1);
  assert.ok(Math.abs(result.all.brier! - 0.09) < 1e-12);
  assert.equal(result.all.persistenceBrier, 1);
  assert.equal(result.all.persistenceCalibration[0].observedFrequency, 1);
  assert.equal(result.calibration[3].samples, 1);
  assert.equal(result.calibration[3].observedFrequency, 1);
  assert.equal(result.transition.onset.mosmix.hits, 1);
  assert.equal(result.categorical.prevailing.taf.misses, 1);
  assert.equal(result.categorical.anyCondition.taf.hits, 1);
  assert.equal(result.categorical.anyCondition.mosmix.samples, 1);
  assert.equal(result.events.onset.eligible, 1);
  assert.equal(result.events.onset.detected, 1);
  const legacy = {
    ...row,
    forecasts: [{ lead: 3 as const, target, taf: null }],
  };
  const noCategory = forecastDiagnostics(
    [legacy],
    [run],
    [previous, observed],
    now,
  ).horizons[0];
  assert.equal(noCategory.all.samples, 1);
  assert.equal(noCategory.categorical.anyCondition.taf.samples, 0);
  const tooLate = { ...run, recordedAt: stamp(1), fetchedAt: stamp(1) };
  assert.equal(
    forecastDiagnostics([row], [tooLate], [previous, observed], now).horizons[0]
      .all.samples,
    0,
  );
});

test("a recovery is measured separately and missing boundary observations are censored", () => {
  const target = stamp(4),
    now = Date.parse(stamp(5));
  const row: ComparisonRecord = {
    recordedAt: stamp(0, 5),
    observedAt: stamp(0),
    observedVisibility: 500,
    tafIssueAt: null,
    tafFetchedAt: null,
    forecasts: [{ lead: 3, target, taf: null }],
  };
  const run: MosmixArchive = {
    issued: "2026-10-05T23:00:00.000Z",
    fetchedAt: stamp(0, 3),
    recordedAt: stamp(0, 3),
    time: [target],
    values: { VV10: [20] },
  };
  const before = observation(
    "EPKK 060300Z 08003KT 0500 FG BKN004 04/03 Q1015",
    stamp(3),
  );
  const after = observation(
    "EPKK 060400Z 08003KT 3000 BR BKN004 04/03 Q1015",
    target,
  );
  const result = forecastDiagnostics([row], [run], [before, after], now)
    .horizons[0];
  assert.equal(result.transition.recovery.mosmix.hits, 1);
  assert.equal(result.events.recovery.detected, 1);
  assert.equal(
    forecastDiagnostics([row], [run], [after], now).horizons[0].events.recovery
      .eligible,
    0,
  );
});

test("TAF archive stores first receipt once, preserves revisions, and reports source health", async () => {
  const { archiveAviation } =
    await import("../src/lib/weather/aviation-archive");
  const { getSourceQuality } =
    await import("../src/lib/weather/source-quality");
  const oldUrl = process.env.UPSTASH_REDIS_REST_URL,
    oldToken = process.env.UPSTASH_REDIS_REST_TOKEN,
    fetchBefore = globalThis.fetch,
    nowBefore = Date.now;
  const now = Date.parse(stamp(0, 6));
  Date.now = () => now;
  process.env.UPSTASH_REDIS_REST_URL = "https://storage.invalid";
  process.env.UPSTASH_REDIS_REST_TOKEN = "test";
  const locks = new Set<string>(),
    sets = new Map<string, Map<string, number>>(),
    commands: (string | number)[][] = [];
  const z = (key: string) => {
    if (!sets.has(key)) sets.set(key, new Map());
    return sets.get(key)!;
  };
  let failTaf = false;
  globalThis.fetch = async (_input, init) => {
    const c = JSON.parse(String(init?.body)) as (string | number)[];
    commands.push(c);
    let result: unknown = 1;
    if (failTaf && String(c[1]).includes("taf-issues"))
      throw Error("storage error");
    if (c[0] === "MGET") result = c.slice(1).map((key) => locks.has(String(key)) ? "1" : null);
    if (c[0] === "EVAL") {
      const lock = String(c[3]);
      if (locks.has(lock)) result = 0;
      else {
        locks.add(lock);
        z(String(c[4])).set(String(c[6]), Number(c[5]));
      }
    }
    if (c[0] === "ZREVRANGE")
      result = [...z(String(c[1]))]
        .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
        .map(([v]) => v)
        .slice(0, Number(c[3]) + 1);
    if (c[0] === "ZCOUNT")
      result = [...z(String(c[1])).values()].filter(
        (t) => t >= Number(c[2]) && t <= Number(c[3]),
      ).length;
    return Response.json({ result });
  };
  try {
    const a = snapshot();
    a.history.push(observation("EPKK 052330Z 08003KT 2000 BR BKN004 04/03 Q1015", "2026-10-05T23:30:00.000Z"));
    await Promise.all([
      archiveAviation(a, stamp(0, 6)),
      archiveAviation(a, stamp(0, 6)),
    ]);
    const beforeRepeat = commands.filter((c) => c[0] === "EVAL").length;
    await archiveAviation(a, stamp(0, 6));
    assert.equal(commands.filter((c) => c[0] === "EVAL").length, beforeRepeat, "already archived reports do not cause repeated writes");
    const amended = snapshot();
    amended.taf!.raw += " AMD";
    await archiveAviation(amended, stamp(0, 6));
    assert.equal(z("krk:v2:metar-receipts").size, 2);
    assert.equal(z("krk:v2:taf-issues").size, 2);
    const health = await getSourceQuality(now);
    assert.equal(health.metar.last24h, 2);
    assert.equal(health.taf.last24h, 2);
    assert.equal(health.metar.lastIssuedAt, stamp(0));
    assert.equal(health.metar.lastFetchedAt, stamp(0, 5));
    assert.equal(health.mosmix.available, true);
    assert.equal(health.mosmix.lastRecordedAt, null);
    failTaf = true;
    const partial = await getSourceQuality(now);
    assert.equal(partial.taf.available, false);
    assert.equal(partial.metar.available, true);
  } finally {
    globalThis.fetch = fetchBefore;
    Date.now = nowBefore;
    if (oldUrl === undefined) delete process.env.UPSTASH_REDIS_REST_URL;
    else process.env.UPSTASH_REDIS_REST_URL = oldUrl;
    if (oldToken === undefined) delete process.env.UPSTASH_REDIS_REST_TOKEN;
    else process.env.UPSTASH_REDIS_REST_TOKEN = oldToken;
  }
});

test("calendar-week block bootstrap gives a paired uncertainty interval only with enough independent blocks", async () => {
  const { pairedWeekInterval } =
    await import("../src/lib/weather/forecast-diagnostics");
  const start = Date.UTC(2026, 0, 5),
    week = 7 * 86400000;
  assert.equal(pairedWeekInterval([{ at: start, difference: -0.1 }]), null);
  const rows = Array.from({ length: 6 }, (_, i) => ({
    at: start + i * week,
    difference: i < 3 ? -0.1 : 0.1,
  }));
  const interval = pairedWeekInterval(rows)!;
  assert.equal(interval.blocks, 6);
  assert.ok(interval.low <= 0 && interval.high >= 0);
  assert.deepEqual(pairedWeekInterval(rows), interval);
});
