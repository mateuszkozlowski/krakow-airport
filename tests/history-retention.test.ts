import { test } from "node:test";
import assert from "node:assert/strict";
import { collect } from "../src/lib/weather/history";
import { getMosmixQuality } from "../src/lib/weather/mosmix-quality";
import { saveMosmixRun } from "../src/lib/weather/mosmix-archive";
import { observation } from "../src/lib/weather/parse";
import { assess } from "../src/lib/weather/engine";
import type { Snapshot } from "../src/lib/weather/model";

// A fake Upstash with atomic EVAL and sorted sets; never contacts live services.
test("retries keep the first MOSMIX issue and one successful collection per half-hour, with 400-day retention", async () => {
  const oldUrl = process.env.UPSTASH_REDIS_REST_URL,
    oldToken = process.env.UPSTASH_REDIS_REST_TOKEN;
  const fetchBefore = globalThis.fetch,
    nowBefore = Date.now;
  let now = Date.parse("2026-10-06T00:05:00Z");
  Date.now = () => now;
  process.env.UPSTASH_REDIS_REST_URL = "https://cache.invalid";
  process.env.UPSTASH_REDIS_REST_TOKEN = "test";
  const strings = new Map<string, string>(),
    sets = new Map<string, Map<string, number>>(),
    commands: (string | number)[][] = [];
  const z = (key: string) => {
    if (!sets.has(key)) sets.set(key, new Map());
    return sets.get(key)!;
  };
  globalThis.fetch = async (_input, init) => {
    const c = JSON.parse(String(init?.body)) as (string | number)[];
    commands.push(c);
    let result: unknown = 1;
    if (c[0] === "EVAL") {
      const lock = String(c[3]),
        key = String(c[4]);
      if (strings.has(lock)) result = 0;
      else {
        strings.set(lock, "1");
        z(key).set(String(c[6]), Number(c[5]));
      }
    } else if (c[0] === "ZADD") {
      const key = String(c[1]),
        nx = c[2] === "NX",
        index = nx ? 3 : 2;
      for (let i = index; i < c.length; i += 2)
        if (!nx || !z(key).has(String(c[i + 1])))
          z(key).set(String(c[i + 1]), Number(c[i]));
    } else if (c[0] === "ZREMRANGEBYSCORE") {
      for (const [member, score] of z(String(c[1])))
        if (score <= Number(c[3])) z(String(c[1])).delete(member);
    } else if (c[0] === "ZRANGEBYSCORE") {
      result = [...z(String(c[1]))]
        .filter(([, score]) => score >= Number(c[2]))
        .sort((a, b) => a[1] - b[1])
        .map(([member]) => member);
    } else if (c[0] === "ZREVRANGE") {
      const entry = [...z(String(c[1]))].sort((a, b) => b[1] - a[1])[0];
      result = entry ? [entry[0], String(entry[1])] : [];
    } else if (c[0] === "ZCOUNT")
      result = [...z(String(c[1])).values()].filter(
        (score) => score >= Number(c[2]) && score <= Number(c[3]),
      ).length;
    return Response.json({ result });
  };
  try {
    const observed = observation(
      "EPKK 060000Z 08003KT 2000 BR BKN004 04/03 Q1015",
      "2026-10-06T00:00:00Z",
    );
    const source = {
      state: "fresh" as const,
      fetchedAt: new Date(now).toISOString(),
      detail: "test",
    };
    const snapshot: Snapshot = {
      version: 2,
      generatedAt: source.fetchedAt,
      observed,
      history: [observed],
      forecast: [],
      current: {
        arrival: assess(observed.conditions, "arrival"),
        departure: assess(observed.conditions, "departure"),
      },
      sources: { metar: source, taf: source, model: source, ensemble: source },
      taf: null,
      ensemble: [],
      fogSignal: null,
    };
    const run = {
      issued: "2026-10-05T23:00:00.000Z",
      fetchedAt: source.fetchedAt,
      recordedAt: source.fetchedAt,
      time: ["2026-10-06T03:00:00.000Z"],
      values: { VV10: [37.6] },
    };
    await Promise.all([
      saveMosmixRun(run),
      saveMosmixRun({ ...run, values: { VV10: [99] } }),
    ]);
    const saved = [...z("krk:v2:mosmix-runs").keys()];
    assert.equal(saved.length, 1);
    assert.equal(JSON.parse(saved[0]).values.VV10[0], 37.6);
    await Promise.all([
      collect(snapshot, source.fetchedAt),
      collect(snapshot, source.fetchedAt),
    ]);
    let stats = await getMosmixQuality(now);
    assert.equal(stats.collection.last24h, 1);
    assert.equal(stats.collection.lastRecordedAt, source.fetchedAt);
    assert.equal(z("krk:v2:observations").size, 1);
    assert.equal(z("krk:v2:comparison-records").size, 1);
    now += 30 * 60000;
    await collect(snapshot, new Date(now).toISOString());
    stats = await getMosmixQuality(now);
    assert.equal(stats.collection.last24h, 2);
    assert.equal(z("krk:v2:comparison-records").size, 2);
    assert.ok(
      commands.some(
        (c) =>
          c[0] === "EXPIRE" &&
          c[1] === "krk:v2:observations" &&
          c[2] === 401 * 86400,
      ),
    );
    assert.ok(
      commands.some(
        (c) =>
          c[0] === "EXPIRE" &&
          c[1] === "krk:v2:mosmix-runs" &&
          c[2] === 401 * 86400,
      ),
    );
    assert.ok(
      commands.some(
        (c) =>
          c[0] === "ZREMRANGEBYSCORE" &&
          c[1] === "krk:v2:observations" &&
          c[3] === Date.now() - 400 * 86400000,
      ),
    );
  } finally {
    globalThis.fetch = fetchBefore;
    Date.now = nowBefore;
    if (oldUrl === undefined) delete process.env.UPSTASH_REDIS_REST_URL;
    else process.env.UPSTASH_REDIS_REST_URL = oldUrl;
    if (oldToken === undefined) delete process.env.UPSTASH_REDIS_REST_TOKEN;
    else process.env.UPSTASH_REDIS_REST_TOKEN = oldToken;
  }
});

test("only the manual GitHub collector remains, with Vercel as a daily backup", async () => {
  const { readFileSync, existsSync } = await import("node:fs");
  const workflow = readFileSync(
    ".github/workflows/weather-collect.yml",
    "utf8",
  );
  assert.match(workflow, /workflow_dispatch:/);
  assert.doesNotMatch(workflow, /\bschedule\s*:/);
  assert.equal(existsSync(".github/workflows/weather-history.yml"), false);
  const config = JSON.parse(readFileSync("vercel.json", "utf8"));
  assert.deepEqual(config.crons, [
    { path: "/api/weather/collect", schedule: "0 18 * * *" },
  ]);
});
