import { test } from "node:test";
import assert from "node:assert/strict";
import { winterEvidence } from "../src/lib/weather/winter-research";
import { collectWinterEvidence, getWinterHealth, winterArchiveKey } from "../src/lib/weather/winter-archive";
import type { Conditions, Observation, Period, Snapshot } from "../src/lib/weather/model";
import type { LocalReport } from "../src/lib/weather/fog-v2-inputs";

const now = Date.parse("2027-01-03T00:05:00Z"), hour = 3600000;
const iso = (n: number) => new Date(n).toISOString();
const base: Conditions = { visibility: 4000, ceiling: 1000, wind: null, weather: [], temperature: 0, dewpoint: -1, rvr: [], cavok: false };
const assessment = { level: 2 as const, reasons: [], crosswind: null, basis: "visibility" as const };
const obs = (min: number, codes: string[]): Observation => ({ at: iso(now + min * 60000), raw: `METAR EPKK ${min} ${codes.join(" ")}`, conditions: { ...base, weather: codes } });
const local: LocalReport[] = [{ station: "350190566", temperature: { value: 0.1, at: iso(now - 40 * 60000) }, groundTemperature: null, humidity: null, wind: null, windDirection: null, rain10m: { value: 1.2, at: iso(now - 5 * 60000) } }];
const inputs = { recordedAt: iso(now), local, failed: [] as string[] };
function make(): Snapshot {
  const source = { state: "fresh" as const, fetchedAt: iso(now - 60000), detail: "test" };
  const history = [obs(-125, []), obs(-95, ["-SN"]), obs(-65, ["SN"]), obs(-35, ["SN"]), obs(-5, ["FZRA"])];
  const period = (offset: number, codes: string[]): Period => ({ start: iso(now + offset * hour), end: iso(now + (offset + 1) * hour), source: "TAF", conditions: { ...base, weather: codes }, arrival: assessment, departure: assessment, scenarios: [] });
  const first = period(1, ["-SN"]), second = period(2, ["+SN"]);
  first.scenarios = [{ kind: "TEMPO", probability: 30, conditions: { ...base, weather: ["FZRA"] }, arrival: assessment, departure: assessment }];
  second.scenarios = [{ kind: "TEMPO", probability: 30, conditions: { ...base, weather: ["FZRA"] }, arrival: assessment, departure: assessment }];
  return { version: 2, generatedAt: iso(now - 30000), observed: history.at(-1)!, history, forecast: [first, second], current: { arrival: assessment, departure: assessment }, sources: { metar: source, taf: source, model: source, ensemble: source }, taf: { raw: "TAF EPKK test", issued: iso(now - hour), end: iso(now + 20 * hour) }, ensemble: [], fogSignal: null };
}

test("winter observations bracket onset and end without claiming uninterrupted snow", () => {
  const s = make(), before = structuredClone(s), result = winterEvidence(s, inputs);
  assert.deepEqual(s, before);
  const snow = result.observed.find((x) => x.phenomenon === "snow")!;
  assert.equal(snow.current, false);
  assert.deepEqual(snow.episodes[0], { phenomenon: "snow", firstReportAt: iso(now - 95 * 60000), lastReportAt: iso(now - 35 * 60000), onsetAfter: iso(now - 125 * 60000), endedBy: iso(now - 5 * 60000), elapsedBetweenPositiveReportsMinutes: 60, reportCount: 3, censored: false, continuityNotProven: true });
  const freezing = result.observed.find((x) => x.phenomenon === "freezing_precipitation")!;
  assert.equal(freezing.current, true);
  assert.equal(freezing.episodes[0].onsetAfter, iso(now - 35 * 60000));
  assert.equal(freezing.episodes[0].censored, true);
  assert.equal(result.imgw.rain10m?.value, 1.2);
  assert.equal(result.imgw.accumulated, null);
});

test("TAF prevailing snow and possible freezing rain remain distinct windows", () => {
  const result = winterEvidence(make(), inputs);
  assert.deepEqual(result.forecastCoverage, [{ source: "TAF", start: iso(now + hour), end: iso(now + 3 * hour) }]);
  const snow = result.forecastWindows.find((w) => w.phenomenon === "snow")!;
  const rain = result.forecastWindows.find((w) => w.phenomenon === "freezing_precipitation")!;
  assert.deepEqual([snow.start, snow.end, snow.windowMinutes, snow.variant, snow.probability, snow.intermittentOrTransition], [iso(now + hour), iso(now + 3 * hour), 120, "prevailing", null, false]);
  assert.deepEqual([rain.start, rain.end, rain.windowMinutes, rain.variant, rain.probability, rain.intermittentOrTransition], [iso(now + hour), iso(now + 3 * hour), 120, "TEMPO", 30, true]);
  assert.deepEqual(snow.codes, ["+SN", "-SN"]);
  assert.deepEqual(snow.slices.map((x) => x.codes), [["-SN"], ["+SN"]]);
  assert.equal(snow.slices[0].temperatureSource, "model");
});

test("overlapping TEMPO alternatives do not double the window duration", () => {
  const s = make();
  s.forecast[0].scenarios.push({ ...s.forecast[0].scenarios[0] });
  const result = winterEvidence(s, inputs);
  const freezing = result.forecastWindows.filter((w) => w.phenomenon === "freezing_precipitation");
  assert.equal(freezing.length, 1);
  assert.equal(freezing[0].windowMinutes, 120);
  assert.equal(freezing[0].slices.length, 3);
  assert.equal(freezing[0].probability, 30);
  assert.equal(freezing[0].intermittentOrTransition, true);
});

test("gaps, unknown precipitation and stale sources never become a clear reading", () => {
  const s = make();
  s.history = [obs(-230, []), obs(-200, ["SN"]), obs(-5, ["BLSN"])]; s.observed = s.history.at(-1)!;
  const snow = winterEvidence(s, inputs).observed[0];
  assert.equal(snow.current, null);
  assert.equal(snow.episodes[0].onsetAfter, iso(now - 230 * 60000));
  assert.equal(snow.episodes[0].endedBy, null);
  assert.equal(snow.episodes[0].censored, true);
  s.sources.metar.state = "stale";
  s.sources.taf.fetchedAt = iso(now + 1);
  const result = winterEvidence(s, inputs);
  assert.equal(result.observed[0].current, null);
  assert.deepEqual(result.observed[0].episodes, []);
  assert.deepEqual(result.forecastWindows, []);
  assert.deepEqual(result.forecastCoverage, []);
  assert.equal(winterEvidence(make(), { ...inputs, local: [] }).imgw.rain10m, null);
});

test("conflicting reports at the same timestamp are unknown, not a snow transition", () => {
  const s = make();
  s.history = [obs(-35, []), obs(-5, ["SN"]), obs(-5, [])]; s.observed = s.history[1];
  const result = winterEvidence(s, inputs);
  assert.equal(result.observed[0].current, null);
  assert.deepEqual(result.observed[0].episodes, []);
});

test("future or late received observations never leak into a frozen record", () => {
  const s = make();
  const baseline = winterEvidence(s, inputs);
  s.history.push(obs(10, ["+SN"]));
  const result = winterEvidence(s, inputs);
  assert.deepEqual(result.observed, baseline.observed);
  assert.throws(() => winterEvidence({ ...s, generatedAt: iso(now + 1) }, inputs), /chronology/);
});

test("winter research archive is idempotent and keeps its records without expiry", async () => {
  const saved = [process.env.UPSTASH_REDIS_REST_URL, process.env.UPSTASH_REDIS_REST_TOKEN], oldFetch = globalThis.fetch;
  process.env.UPSTASH_REDIS_REST_URL = "https://winter-storage.test"; process.env.UPSTASH_REDIS_REST_TOKEN = "test";
  const ids = new Set<string>(), commands: (string | number)[][] = [], records: string[] = [];
  globalThis.fetch = async (input, init) => {
    assert.equal(String(input), "https://winter-storage.test");
    const c = JSON.parse(String(init?.body)) as (string | number)[]; commands.push(c);
    if (c[0] === "EVAL") {
      const id = String(c[3]); if (ids.has(id)) return Response.json({ result: 0 });
      ids.add(id); records.push(String(c[6])); return Response.json({ result: 1 });
    }
    return Response.json({ result: 1 });
  };
  try {
    assert.equal((await collectWinterEvidence(make(), inputs)).stored, true);
    assert.equal((await collectWinterEvidence(make(), inputs)).stored, false);
    assert.equal(records.length, 1);
    assert.ok(commands.some((c) => c[0] === "PERSIST" && c[1] === winterArchiveKey));
    assert.ok(!commands.some((c) => ["DEL", "EXPIRE", "ZREMRANGEBYSCORE"].includes(String(c[0]))));
  } finally {
    globalThis.fetch = oldFetch;
    for (const [i, name] of ["UPSTASH_REDIS_REST_URL", "UPSTASH_REDIS_REST_TOKEN"].entries())
      if (saved[i] === undefined) delete process.env[name]; else process.env[name] = saved[i];
  }
});


test("health reports archive freshness without publishing research records", async () => {
  const saved = [process.env.UPSTASH_REDIS_REST_URL, process.env.UPSTASH_REDIS_REST_TOKEN], oldFetch = globalThis.fetch;
  process.env.UPSTASH_REDIS_REST_URL = "https://winter-health.test"; process.env.UPSTASH_REDIS_REST_TOKEN = "test";
  const row = winterEvidence(make(), inputs);
  globalThis.fetch = async (_input, init) => {
    const c = JSON.parse(String(init?.body)) as (string | number)[];
    return Response.json({ result: c[0] === "ZREVRANGE" ? [JSON.stringify(row)] : c[0] === "ZCOUNT" ? 8 : null });
  };
  try {
    const health = await getWinterHealth(now);
    assert.equal(health.available, true);
    assert.equal(health.lastRecordedAt, iso(now));
    assert.equal(health.recordsLast24h, 8);
    assert.equal(health.latest?.imgwRainAt, iso(now - 5 * 60000));
    assert.equal(health.latest?.forecastWindows, 2);
    assert.equal("observed" in health, false);
  } finally {
    globalThis.fetch = oldFetch;
    for (const [i, name] of ["UPSTASH_REDIS_REST_URL", "UPSTASH_REDIS_REST_TOKEN"].entries())
      if (saved[i] === undefined) delete process.env[name]; else process.env[name] = saved[i];
  }
});
