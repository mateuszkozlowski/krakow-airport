import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { gunzipSync } from "node:zlib";
import { saveDecisionAudit, v1SkipReasons, decisionAuditKey } from "../src/lib/weather/decision-audit";
import { observation } from "../src/lib/weather/parse";
import { assess } from "../src/lib/weather/engine";
import type { Snapshot } from "../src/lib/weather/model";

const at = "2027-01-01T10:00:00.000Z";
function fixture(): Snapshot {
  const o = observation("EPKK 011000Z 24008KT CAVOK 05/01 Q1004", at);
  const status = { state: "fresh" as const, fetchedAt: "2027-01-01T10:05:00.000Z", detail: "test" };
  return { version: 2, generatedAt: status.fetchedAt, observed: o, history: [o],
    forecast: [], current: { arrival: assess(o.conditions, "arrival"), departure: assess(o.conditions, "departure") },
    sources: { metar: status, taf: status, model: status, ensemble: status }, taf: null, ensemble: [], fogSignal: null };
}

test("decision audit stores a complete, compressed and verifiable weather snapshot without request data", async () => {
  const before = globalThis.fetch, url = process.env.UPSTASH_REDIS_REST_URL, token = process.env.UPSTASH_REDIS_REST_TOKEN;
  process.env.UPSTASH_REDIS_REST_URL = "https://audit.test"; process.env.UPSTASH_REDIS_REST_TOKEN = "test";
  const commands: (string | number)[][] = [];
  globalThis.fetch = async (_url, init) => { commands.push(JSON.parse(String(init?.body))); return Response.json({ result: 1 }); };
  try {
    const snapshot = Object.assign(fixture(), { userIp: "example-private-ip" });
    await saveDecisionAudit("weather-and-v1", "2027-01-01T10:05:10.000Z", snapshot, { shadow: { status: "skipped" } });
    await saveDecisionAudit("weather-and-v1", "2027-01-01T10:05:10.000Z", snapshot, { shadow: { status: "skipped" } });
    const adds = commands.filter((c) => c[0] === "ZADD" && c[1] === decisionAuditKey);
    assert.equal(adds.length, 2);
    const first = JSON.parse(String(adds[0][3])), second = JSON.parse(String(adds[1][3]));
    assert.notEqual(first.id, second.id, "separate attempts remain separately recorded");
    const bytes = gunzipSync(Buffer.from(first.data, "base64"));
    assert.equal(createHash("sha256").update(bytes).digest("hex"), first.sha256);
    const payload = JSON.parse(bytes.toString());
    assert.equal(payload.weather.observed.raw, snapshot.observed!.raw);
    assert.deepEqual(payload.weather.current, snapshot.current);
    assert.equal(payload.snapshotSha256, createHash("sha256").update(JSON.stringify(payload.weather)).digest("hex"));
    assert.equal(first.snapshotSha256, payload.snapshotSha256);
    assert.equal(payload.models.length, 3);
    assert.ok(payload.models.every((m: { jsonSha256: string }) => /^[a-f0-9]{64}$/.test(m.jsonSha256)));
    assert.equal(bytes.toString().includes("example-private-ip"), false);
    assert.ok(commands.some((c) => c[0] === "PERSIST" && c[1] === decisionAuditKey));
    assert.ok(!commands.some((c) => ["DEL", "EXPIRE", "ZREMRANGEBYSCORE"].includes(String(c[0])) && c[1] === decisionAuditKey));
  } finally {
    globalThis.fetch = before;
    if (url === undefined) delete process.env.UPSTASH_REDIS_REST_URL; else process.env.UPSTASH_REDIS_REST_URL = url;
    if (token === undefined) delete process.env.UPSTASH_REDIS_REST_TOKEN; else process.env.UPSTASH_REDIS_REST_TOKEN = token;
  }
});

test("unavailable v1 records concrete input and history reasons", () => {
  const s = fixture();
  s.sources.metar = { ...s.sources.metar, state: "stale" };
  s.observed!.conditions.dewpoint = null;
  const reasons = v1SkipReasons(s, "2027-01-01T11:00:00.000Z");
  assert.ok(reasons.includes("metar_not_fresh"));
  assert.ok(reasons.includes("dewpoint_missing"));
  assert.ok(reasons.includes("metar_older_than_45_minutes"));
  s.observed!.conditions.dewpoint = 1;
  assert.ok(v1SkipReasons(s, "2027-01-01T10:05:10.000Z").includes("history_24h_incomplete"));
});

test("an audit storage failure does not stop the weather collector", async () => {
  const { collect } = await import("../src/lib/weather/history");
  const before = globalThis.fetch, oldError = console.error;
  const url = process.env.UPSTASH_REDIS_REST_URL, token = process.env.UPSTASH_REDIS_REST_TOKEN;
  process.env.UPSTASH_REDIS_REST_URL = "https://audit.test"; process.env.UPSTASH_REDIS_REST_TOKEN = "test";
  const commands: (string | number)[][] = [];
  globalThis.fetch = async (_url, init) => {
    const c = JSON.parse(String(init?.body)) as (string | number)[]; commands.push(c);
    if (c[0] === "ZADD" && c[1] === decisionAuditKey) throw Error("audit unavailable");
    return Response.json({ result: 1 });
  };
  console.error = () => {};
  try {
    await collect(fixture(), "2027-01-01T10:05:10.000Z");
    assert.ok(commands.some((c) => c[0] === "ZADD" && c[1] === "krk:v2:collection-slots"));
  } finally {
    globalThis.fetch = before; console.error = oldError;
    if (url === undefined) delete process.env.UPSTASH_REDIS_REST_URL; else process.env.UPSTASH_REDIS_REST_URL = url;
    if (token === undefined) delete process.env.UPSTASH_REDIS_REST_TOKEN; else process.env.UPSTASH_REDIS_REST_TOKEN = token;
  }
});

test("a lost audit write response retries the same immutable record", async () => {
  const before = globalThis.fetch, url = process.env.UPSTASH_REDIS_REST_URL, token = process.env.UPSTASH_REDIS_REST_TOKEN;
  process.env.UPSTASH_REDIS_REST_URL = "https://audit.test"; process.env.UPSTASH_REDIS_REST_TOKEN = "test";
  const attempts: string[] = [];
  globalThis.fetch = async (_url, init) => {
    const c = JSON.parse(String(init?.body)) as (string | number)[];
    if (c[0] === "ZADD" && c[1] === decisionAuditKey) {
      attempts.push(String(c[3]));
      if (attempts.length === 1) throw Error("response lost");
    }
    return Response.json({ result: 1 });
  };
  try {
    await saveDecisionAudit("weather-and-v1", "2027-01-01T10:05:10.000Z", fixture(), {});
    assert.equal(attempts.length, 2);
    assert.equal(attempts[0], attempts[1]);
  } finally {
    globalThis.fetch = before;
    if (url === undefined) delete process.env.UPSTASH_REDIS_REST_URL; else process.env.UPSTASH_REDIS_REST_URL = url;
    if (token === undefined) delete process.env.UPSTASH_REDIS_REST_TOKEN; else process.env.UPSTASH_REDIS_REST_TOKEN = token;
  }
});

test("a failed v1 archival keeps an audit of the calculated prediction when possible", async () => {
  const { collect } = await import("../src/lib/weather/history");
  const before = globalThis.fetch, url = process.env.UPSTASH_REDIS_REST_URL, token = process.env.UPSTASH_REDIS_REST_TOKEN;
  process.env.UPSTASH_REDIS_REST_URL = "https://audit.test"; process.env.UPSTASH_REDIS_REST_TOKEN = "test";
  const s = fixture();
  s.history = Array.from({ length: 53 }, (_, i) => {
    const time = new Date(Date.parse(at) - i * 30 * 60000).toISOString();
    const stamp = time.slice(8, 10) + time.slice(11, 16).replace(":", "");
    return observation(`EPKK ${stamp}Z 24008KT CAVOK 05/01 Q1004`, time);
  });
  s.observed = s.history[0];
  const audit: string[] = [];
  globalThis.fetch = async (_url, init) => {
    const c = JSON.parse(String(init?.body)) as (string | number)[];
    if (c[0] === "EVAL" && String(c[3]).startsWith("krk:v2:shadow-prediction:")) throw Error("prediction archive unavailable");
    if (c[0] === "ZADD" && c[1] === decisionAuditKey) audit.push(String(c[3]));
    return Response.json({ result: 1 });
  };
  try {
    await assert.rejects(collect(s, "2027-01-01T10:05:10.000Z"));
    assert.equal(audit.length, 1);
    const envelope = JSON.parse(audit[0]);
    const trace = JSON.parse(gunzipSync(Buffer.from(envelope.data, "base64")).toString());
    assert.equal(trace.details.shadow.status, "predicted");
    assert.equal(trace.details.shadow.archiveFailed, true);
    assert.equal(trace.details.shadow.stored, null);
    assert.ok(Number.isFinite(trace.details.shadow.prediction.modelProbability));
  } finally {
    globalThis.fetch = before;
    if (url === undefined) delete process.env.UPSTASH_REDIS_REST_URL; else process.env.UPSTASH_REDIS_REST_URL = url;
    if (token === undefined) delete process.env.UPSTASH_REDIS_REST_TOKEN; else process.env.UPSTASH_REDIS_REST_TOKEN = token;
  }
});

test("public audit health exposes timestamps and counts, not raw records", async () => {
  const { getDecisionAuditHealth } = await import("../src/lib/weather/decision-audit");
  const before = globalThis.fetch, url = process.env.UPSTASH_REDIS_REST_URL, token = process.env.UPSTASH_REDIS_REST_TOKEN;
  process.env.UPSTASH_REDIS_REST_URL = "https://audit.test"; process.env.UPSTASH_REDIS_REST_TOKEN = "test";
  globalThis.fetch = async (_url, init) => {
    const c = JSON.parse(String(init?.body)) as (string | number)[];
    return Response.json({ result: c[0] === "ZREVRANGE" ? [JSON.stringify({ loggedAt: at, data: "private-archive-content" })] : 42 });
  };
  try {
    const health = await getDecisionAuditHealth(Date.parse(at));
    assert.deepEqual(health, { available: true, lastRecordedAt: at, last24h: 42 });
    assert.doesNotMatch(JSON.stringify(health), /private-archive-content/);
  } finally {
    globalThis.fetch = before;
    if (url === undefined) delete process.env.UPSTASH_REDIS_REST_URL; else process.env.UPSTASH_REDIS_REST_URL = url;
    if (token === undefined) delete process.env.UPSTASH_REDIS_REST_TOKEN; else process.env.UPSTASH_REDIS_REST_TOKEN = token;
  }
});
