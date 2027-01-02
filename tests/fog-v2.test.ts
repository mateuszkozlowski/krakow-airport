import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import references from "./fixtures/fog-v2-parity.json";
import { extraFeatures, selectSynop } from "../src/lib/weather/fog-v2-features";
import type { NearReport, SynopReport } from "../src/lib/weather/fog-v2-features";
import { parseLocal, parseNear, parseSynop } from "../src/lib/weather/fog-v2-inputs";
import { fogProbability } from "../src/lib/weather/fog-shadow";
import {
  collectFogV2,
  evaluateFogV2,
  fogV2Models,
  fogV2Predictions,
  fogV2Probability,
  type FogV2Prediction,
} from "../src/lib/weather/fog-v2";
import type { Conditions, Observation, Snapshot } from "../src/lib/weather/model";

const issued = Date.parse("2026-10-06T06:00:00.000Z");
const recorded = "2026-10-06T06:05:00.000Z";
const iso = (at: number) => new Date(at).toISOString();
const hour = 3600000;
function observed(at: number, visibility: number): Observation {
  const conditions: Conditions = {
    visibility,
    ceiling: 500,
    wind: { direction: 80, speed: 3, gust: null, variable: false },
    weather: ["BR"],
    temperature: 4,
    dewpoint: 3,
    rvr: [],
    cavok: false,
  };
  return { at: iso(at), raw: "EPKK 08003KT BKN005 04/03 Q1015", conditions };
}
function sample(): Snapshot {
  const source = { state: "fresh" as const, fetchedAt: recorded, detail: "test" };
  const history = Array.from({ length: 53 }, (_, i) =>
    observed(issued - i * 30 * 60000, i ? 4000 : 2000),
  );
  const assessment = { level: 1 as const, reasons: [], crosswind: null, basis: "visibility" as const };
  return {
    version: 2,
    generatedAt: recorded,
    observed: history[0],
    history,
    forecast: [
      {
        start: iso(issued),
        end: iso(issued + 24 * hour),
        conditions: history[0].conditions,
        arrival: assessment,
        departure: assessment,
        scenarios: [],
        source: "TAF",
      },
    ],
    current: { arrival: assessment, departure: assessment },
    sources: { metar: source, taf: source, model: source, ensemble: source },
    taf: { raw: "test TAF", issued: iso(issued - hour), end: iso(issued + 24 * hour) },
    ensemble: [],
    fogSignal: null,
  };
}
const synopIds = ["12566", "12650", "12600", "12660", "12575", "12560"];
function inputs() {
  const synop: SynopReport[] = synopIds.flatMap((station) =>
    [0, 1, 2, 3, 4, 5].map((h) => ({
      station,
      at: iso(issued - h * hour),
      temperature: station === "12650" ? 6 : 4.2,
      humidity: station === "12650" ? 30 : 95,
      wind: 1,
      pressure: station === "12650" ? null : 1025 + h / 10,
    })),
  );
  const near: NearReport[] = ["EPKT", "EPRZ", "LKMT", "LZTT"].map((station) => ({
    station,
    at: iso(issued),
    visibility: 3000,
    temperature: 4,
    dewpoint: 3,
  }));
  return { near, synop };
}

test("v2 repeats archived training forecasts and feature lineage", () => {
  const sha = (file: string) =>
    createHash("sha256").update(readFileSync(file)).digest("hex");
  for (const model of [
    JSON.parse(readFileSync("src/lib/weather/artifacts/fog-2h-v2.json", "utf8")),
    JSON.parse(readFileSync("src/lib/weather/artifacts/fog-6h-v2.json", "utf8")),
  ]) {
    assert.equal(sha("src/lib/weather/research-features.ts"), model.baseFeaturesSha256);
    assert.equal(sha("src/lib/weather/fog-v2-features.ts"), model.extraFeaturesSha256);
  }
  assert.ok(references.length >= 10);
  for (const r of references) {
    const model = fogV2Models.find((m) => m.leadHours === r.leadHours)!;
    const base = r.base as Record<string, number>;
    const extra = extraFeatures(base, Date.parse(r.at), r.leadHours, r.near, r.synop);
    assert.deepEqual(extra.missing, []);
    const p = fogV2Probability(model, { ...base, ...extra.features })!;
    assert.ok(Math.abs(p - r.expected) < 1e-12, `${r.leadHours}h ${r.at}`);
  }
  assert.equal(fogV2Probability(fogV2Models[0], { spread: 1 }), null);
});
test("v2 forecasts both horizons, keeps v1 beside it and leaves the snapshot alone", () => {
  const snapshot = sample();
  const before = structuredClone(snapshot);
  const { predictions, missing } = fogV2Predictions(snapshot, inputs(), recorded);
  assert.deepEqual(missing, []);
  assert.deepEqual(predictions.map((p) => p.leadHours), [2, 6]);
  assert.equal(predictions[0].target, "2026-10-06T08:00:00.000Z");
  assert.equal(predictions[1].target, "2026-10-06T12:00:00.000Z");
  assert.ok(predictions[0].v1Probability !== null && predictions[1].v1Probability === null);
  assert.equal(predictions[0].tafProbability, null, "TAF without an explicit PROB is not 0%");
  assert.deepEqual(snapshot, before);
});
test("v2 records only explicit TAF probability known when the prediction was made", () => {
  const snapshot = sample();
  const period = snapshot.forecast[0];
  period.scenarios = [{ kind: "TEMPO", probability: 40,
    conditions: { ...period.conditions, visibility: 500 },
    arrival: period.arrival, departure: period.departure }];
  const result = fogV2Predictions(snapshot, inputs(), recorded);
  assert.deepEqual(result.predictions.map((p) => p.tafProbability), [0.4, 0.4]);
  snapshot.sources.taf.fetchedAt = iso(Date.parse(recorded) + 1);
  assert.deepEqual(fogV2Predictions(snapshot, inputs(), recorded).predictions.map((p) => p.tafProbability), [null, null]);
  period.scenarios[0].conditions.visibility = 700;
  snapshot.sources.taf.fetchedAt = recorded;
  assert.deepEqual(fogV2Predictions(snapshot, inputs(), recorded).predictions.map((p) => p.tafProbability), [null, null]);
});
test("audit keeps a partial 2h decision when the 6h model cannot be evaluated", () => {
  const model = fogV2Models[1];
  const original = model.features;
  try {
    model.features = [...original, "missing_feature"];
    const result = fogV2Predictions(sample(), inputs(), recorded);
    assert.deepEqual(result.predictions, [], "the pre-existing all-or-nothing publication is unchanged");
    assert.equal(result.attempts[0].status, "predicted");
    assert.equal(result.attempts[0].prediction!.leadHours, 2);
    assert.equal(result.attempts[1].status, "skipped");
    assert.deepEqual(result.attempts[1].missing, ["schema"]);
  } finally { model.features = original; }
});
test("missing stations stop the forecast instead of becoming guesses", () => {
  const data = inputs();
  data.synop = data.synop.filter((r) => r.station !== "12650");
  data.near = data.near.filter((r) => r.station !== "EPKT");
  const result = fogV2Predictions(sample(), data, recorded);
  assert.deepEqual(result.predictions, []);
  assert.deepEqual(result.missing.sort(), ["12650", "EPKT"]);
  const stale = sample();
  stale.sources.metar.state = "stale";
  assert.deepEqual(fogV2Predictions(stale, inputs(), recorded).predictions, []);
});
test("later reports never reach an earlier forecast", () => {
  const data = inputs();
  const expected = fogV2Predictions(sample(), data, recorded);
  // The 06:00 SYNOP is too new for a 06:00 METAR; 05:00 is used.
  assert.equal(selectSynop(data.synop, "12566", issued)!.at, iso(issued - hour));
  data.synop.push({ ...data.synop[0], at: iso(issued + hour), temperature: 20 });
  data.near.push({ ...data.near[0], at: iso(issued + 30 * 60000), visibility: 100 });
  assert.deepEqual(fogV2Predictions(sample(), data, recorded), expected);
});
test("live formats: units, separate reading times, bad values and unknown stations", () => {
  const now = Date.parse("2026-12-26T13:28:00Z");
  const synop = parseSynop(
    [
      { id_stacji: "12566", data_pomiaru: "2026-12-26", godzina_pomiaru: "13", temperatura: "4.8", predkosc_wiatru: "2", wilgotnosc_wzgledna: "77.9", cisnienie: "1031.4" },
      { id_stacji: "12650", data_pomiaru: "2026-12-26", godzina_pomiaru: "9", temperatura: "0", predkosc_wiatru: null, wilgotnosc_wzgledna: "280", cisnienie: null },
      { id_stacji: "12600", data_pomiaru: "2026-12-25", godzina_pomiaru: "13", temperatura: "4" },
      { id_stacji: "12375", data_pomiaru: "2026-12-26", godzina_pomiaru: "13", temperatura: "3" },
    ],
    now,
  );
  assert.deepEqual(synop, [
    { station: "12566", at: "2026-12-26T13:00:00.000Z", temperature: 4.8, humidity: 77.9, wind: 2, pressure: 1031.4 },
    { station: "12650", at: "2026-12-26T09:00:00.000Z", temperature: 0, humidity: null, wind: null, pressure: null },
  ]);
  const near = parseNear(
    [
      { icaoId: "LZTT", obsTime: 1798290000, rawOb: "METAR LZTT 261300Z 32004KT 0350 R27/0600 FZFG VV001 M01/M02 Q1028 TEMPO 0200" },
      { icaoId: "EPKT", obsTime: 1798290000, rawOb: "METAR EPKT 261300Z 21006KT CAVOK 05/02 Q1029" },
      { icaoId: "EPKT", obsTime: 1798200000, rawOb: "METAR EPKT 251200Z 21006KT 0100 05/02 Q1029" },
    ],
    now,
  );
  assert.deepEqual(near.map((r) => [r.station, r.visibility, r.temperature, r.dewpoint]), [
    ["LZTT", 350, -1, -2],
    ["EPKT", 10000, 5, 2],
  ]);
  const local = parseLocal(
    [
      { kod_stacji: "249190030", temperatura_powietrza: "3.5", temperatura_powietrza_data: "2026-12-26 12:40:00", wilgotnosc_wzgledna: "87.6", wilgotnosc_wzgledna_data: "2026-12-26 13:10:00", temperatura_gruntu: null, temperatura_gruntu_data: null, opad_10min: "0", opad_10min_data: "2026-12-19 06:00:00" },
      { kod_stacji: "toString" },
    ],
    now,
  );
  assert.equal(local.length, 1);
  assert.deepEqual(local[0].temperature, { value: 3.5, at: "2026-12-26T12:40:00.000Z" });
  assert.deepEqual(local[0].humidity, { value: 87.6, at: "2026-12-26T13:10:00.000Z" });
  assert.equal(local[0].groundTemperature, null);
  assert.equal(local[0].rain10m, null, "a week-old reading is not current");
  assert.throws(() => parseSynop({ error: "maintenance" }, now));
});
test("scoring uses the same hours for every source and ignores repeats", () => {
  const first = fogV2Predictions(sample(), inputs(), recorded).predictions[0];
  const p: FogV2Prediction = { ...first, modelProbability: 0.4, v1Probability: 0.2, tafProbability: 0 };
  const noTaf = { ...p, id: "next", observedAt: iso(issued + hour), recordedAt: iso(issued + hour + 300000), target: iso(issued + 3 * hour), tafProbability: null };
  const late = { ...p, recordedAt: "2026-10-06T06:20:00.000Z", modelProbability: 1 };
  const hindsight = { ...p, id: "hindsight", recordedAt: p.target };
  const now = issued + 12 * hour;
  const [q] = evaluateFogV2(
    [late, p, noTaf, hindsight],
    [observed(issued + 2 * hour, 300), observed(issued + 3 * hour, 300)],
    now,
  );
  assert.equal(q.matched, 2);
  assert.equal(q.all.model.samples, 2);
  assert.equal(q.all.persistence.samples, 2);
  assert.equal(q.allCurrentlyClear.model.samples, 2);
  assert.equal(q.paired.model.samples, 1);
  assert.ok(Math.abs(q.paired.model.brier! - 0.36) < 1e-12);
  assert.ok(Math.abs(q.paired.v1.brier! - 0.64) < 1e-12);
  assert.equal(q.paired.taf.brier, 1);
  assert.equal(q.paired.model.hits, 1);
  assert.equal(q.currentlyClear.model.samples, 1);
});
test("collector saves inputs, reuses earlier SYNOP and survives one provider failing", async () => {
  const saved = [process.env.UPSTASH_REDIS_REST_URL, process.env.UPSTASH_REDIS_REST_TOKEN];
  const originalFetch = globalThis.fetch;
  process.env.UPSTASH_REDIS_REST_URL = "https://fog-storage.test";
  process.env.UPSTASH_REDIS_REST_TOKEN = "test-token";
  const now = Date.now();
  const at = Math.floor(now / (30 * 60000)) * 30 * 60000;
  const snapshot = sample();
  const shift = at - issued;
  const move = (value: string) => iso(Date.parse(value) + shift);
  snapshot.generatedAt = iso(at);
  snapshot.history = snapshot.history.map((o) => ({ ...o, at: move(o.at) }));
  snapshot.observed = snapshot.history[0];
  snapshot.taf = { ...snapshot.taf!, issued: move(snapshot.taf!.issued), end: move(snapshot.taf!.end) };
  snapshot.forecast = snapshot.forecast.map((p) => ({ ...p, start: move(p.start), end: move(p.end) }));
  const top = Math.floor(at / hour) * hour;
  const row = (station: string, h: number) => ({
    id_stacji: station,
    data_pomiaru: iso(top - h * hour).slice(0, 10),
    godzina_pomiaru: String(new Date(top - h * hour).getUTCHours()),
    temperatura: "4.1",
    wilgotnosc_wzgledna: "96",
    predkosc_wiatru: "1",
    cisnienie: "1020",
  });
  const sets = new Map<string, [number, string][]>();
  const commands: (string | number)[][] = [];
  const once = new Set<string>();
  let offset = 0;
  let localWorks = false;
  let winterFails = false;
  globalThis.fetch = (async (input, init) => {
    const url = String(input);
    if (url.includes("/api/data/synop")) return Response.json(synopIds.map((id) => row(id, offset)));
    if (url.includes("/api/data/meteo"))
      return localWorks
        ? Response.json([{ kod_stacji: "249190030", temperatura_powietrza: "3.5", temperatura_powietrza_data: iso(at).slice(0, 19).replace("T", " ") }])
        : new Response(null, { status: 503 });
    if (url.includes("aviationweather.gov"))
      return Response.json(["EPKT", "EPRZ", "LKMT", "LZTT"].map((id) => ({ icaoId: id, obsTime: at / 1000, rawOb: `METAR ${id} 010000Z 08003KT 3000 BR BKN005 04/03 Q1015` })));
    assert.equal(url, "https://fog-storage.test");
    const c = JSON.parse(String(init!.body)) as (string | number)[];
    commands.push(c);
    if (winterFails && c[0] === "EVAL" && c[4] === "krk:v2:winter-precip-research")
      return new Response("failed", { status: 503 });
    let result: unknown = 1;
    if (c[0] === "ZADD") sets.set(String(c[1]), [...(sets.get(String(c[1])) ?? []), [Number(c[2]), String(c[3])]]);
    if (c[0] === "ZRANGEBYSCORE") result = (sets.get(String(c[1])) ?? []).map((e) => e[1]);
    if (c[0] === "EVAL") {
      if (once.has(String(c[3]))) result = 0;
      else {
        once.add(String(c[3]));
        sets.set(String(c[4]), [...(sets.get(String(c[4])) ?? []), [Number(c[5]), String(c[6])]]);
      }
    }
    return Response.json({ result });
  }) as typeof fetch;
  try {
    for (offset of [5, 4, 3]) {
      const partial = await collectFogV2(snapshot);
      assert.equal(partial.predictions, 0);
    }
    offset = 1;
    const result = await collectFogV2(snapshot);
    assert.deepEqual(result, { predictions: 2, missing: [], failed: ["local"] });
    assert.equal(sets.has("krk:v2:fog-local"), false);
    localWorks = true;
    await collectFogV2(snapshot);
    assert.equal(JSON.parse(sets.get("krk:v2:fog-local")![0][1]).local[0].temperature.value, 3.5);
    assert.equal(sets.get("krk:v2:fog-inputs")!.length, 5);
    assert.equal(sets.get("krk:v2:fog-v2-predictions")!.length, 2);
    const traces = sets.get("krk:v2:decision-audit")!.map(([, row]) => {
      const envelope = JSON.parse(row);
      return JSON.parse(gunzipSync(Buffer.from(envelope.data, "base64")).toString());
    });
    assert.ok(traces.some((trace) => trace.details.decisions.every((d: { status: string }) => d.status === "skipped")));
    const calculated = traces.find((trace) => trace.details.decisions.every((d: { status: string }) => d.status === "predicted"));
    assert.ok(calculated);
    assert.equal(calculated.details.decisions.length, 2);
    assert.ok(calculated.details.decisions.every((d: { stored: boolean }) => d.stored));
    const repeated = traces.at(-1);
    assert.ok(repeated.details.decisions.every((d: { stored: boolean }) => !d.stored));
    assert.ok(calculated.details.decisions.every((d: { prediction: { features: Record<string, number> } }) => Object.keys(d.prediction.features).length > 20));
    for (const decision of calculated.details.decisions) {
      const model = fogV2Models.find((item) => item.id === decision.modelId)!;
      assert.equal(fogV2Probability(model, decision.prediction.features), decision.prediction.modelProbability);
    }
    const v1 = calculated.details.v1Comparison.prediction;
    assert.equal(fogProbability(v1.features), v1.modelProbability);
    assert.equal(calculated.details.inputs.near.length, 4);
    assert.ok(calculated.details.inputs.synop.length >= 6);
    assert.equal(calculated.details.v1Comparison.status, "predicted");
    for (const key of ["krk:v2:fog-inputs", "krk:v2:fog-local", "krk:v2:fog-v2-predictions", "krk:v2:fog-v2-collection"]) {
      assert.ok(commands.some((c) => c[0] === "PERSIST" && c[1] === key));
      assert.ok(!commands.some((c) => ["EXPIRE", "ZREMRANGEBYSCORE", "DEL"].includes(String(c[0])) && c[1] === key));
    }
    assert.ok(commands.filter((c) => c[0] === "EVAL").every((c) => !String(c[1]).includes("'EX'")));
    winterFails = true;
    const stillWorks = await collectFogV2(snapshot);
    assert.equal(stillWorks.predictions, 2, "winter storage failure does not stop fog collection");
    const failedAudit = JSON.parse(gunzipSync(Buffer.from(JSON.parse(sets.get("krk:v2:decision-audit")!.at(-1)![1]).data, "base64")).toString());
    assert.equal(failedAudit.details.winter.status, "failed");
  } finally {
    globalThis.fetch = originalFetch;
    for (const [i, name] of ["UPSTASH_REDIS_REST_URL", "UPSTASH_REDIS_REST_TOKEN"].entries())
      if (saved[i] === undefined) delete process.env[name];
      else process.env[name] = saved[i];
  }
});

test("an interrupted research collection records the failed stage when audit storage still works", async () => {
  const saved = [process.env.UPSTASH_REDIS_REST_URL, process.env.UPSTASH_REDIS_REST_TOKEN];
  const originalFetch = globalThis.fetch;
  process.env.UPSTASH_REDIS_REST_URL = "https://fog-storage.test";
  process.env.UPSTASH_REDIS_REST_TOKEN = "test-token";
  const audit: string[] = [];
  globalThis.fetch = (async (input, init) => {
    const url = String(input);
    if (url.includes("danepubliczne.imgw.pl") || url.includes("aviationweather.gov")) return Response.json([]);
    assert.equal(url, "https://fog-storage.test");
    const c = JSON.parse(String(init!.body)) as (string | number)[];
    if (c[0] === "ZADD" && c[1] === "krk:v2:fog-inputs") throw Error("failed");
    if (c[0] === "ZADD" && c[1] === "krk:v2:decision-audit") audit.push(String(c[3]));
    return Response.json({ result: 1 });
  }) as typeof fetch;
  try {
    await assert.rejects(collectFogV2(sample()));
    assert.equal(audit.length, 1);
    const envelope = JSON.parse(audit[0]);
    const trace = JSON.parse(gunzipSync(Buffer.from(envelope.data, "base64")).toString());
    assert.equal(trace.details.status, "failed");
    assert.equal(trace.details.stage, "archive_inputs");
    assert.deepEqual(trace.details.inputs.failed.sort(), ["local", "near", "synop"]);
  } finally {
    globalThis.fetch = originalFetch;
    for (const [i, name] of ["UPSTASH_REDIS_REST_URL", "UPSTASH_REDIS_REST_TOKEN"].entries())
      if (saved[i] === undefined) delete process.env[name]; else process.env[name] = saved[i];
  }
});
