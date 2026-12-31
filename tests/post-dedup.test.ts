import { test } from "node:test";
import assert from "node:assert/strict";
import { publishWeather } from "../src/lib/twitter";
import type { Snapshot } from "../src/lib/weather/model";

test("overlapping and repeated collectors publish one post for the same level", async () => {
  const keys = [
    "TWITTER_API_KEY",
    "TWITTER_API_SECRET",
    "TWITTER_ACCESS_TOKEN",
    "TWITTER_ACCESS_SECRET",
    "X_ALERTS_ENABLED",
    "UPSTASH_REDIS_REST_URL",
    "UPSTASH_REDIS_REST_TOKEN",
  ];
  const previous = keys.map((k) => process.env[k]);
  const fetchBefore = globalThis.fetch;
  keys.forEach((k) => {
    process.env[k] =
      k === "UPSTASH_REDIS_REST_URL"
        ? "https://cache.invalid"
        : k === "X_ALERTS_ENABLED"
          ? "true"
          : "test";
  });
  const store = new Map<string, string>();
  let posts = 0;
  globalThis.fetch = async (input, init) => {
    if (String(input) === "https://api.twitter.com/2/tweets") {
      posts++;
      return Response.json({ data: { id: "fake" } });
    }
    assert.equal(String(input), "https://cache.invalid");
    const c = JSON.parse(String(init?.body)) as (string | number)[];
    const key = String(c[1]);
    if (c[0] === "GET")
      return Response.json({ result: store.get(key) ?? null });
    if (c[0] === "SET") {
      if (c.includes("NX") && store.has(key))
        return Response.json({ result: null });
      store.set(key, String(c[2]));
      return Response.json({ result: "OK" });
    }
    if (c[0] === "INCR") {
      store.set(key, String(Number(store.get(key) ?? 0) + 1));
      return Response.json({ result: Number(store.get(key)) });
    }
    return Response.json({ result: 1 });
  };
  const snapshot = {
    sources: { metar: { state: "fresh" } },
    current: { arrival: { level: 3 }, departure: { level: 2 } },
  } as Snapshot;
  try {
    await Promise.all([publishWeather(snapshot), publishWeather(snapshot)]);
    await publishWeather(snapshot);
    assert.equal(posts, 1);
  } finally {
    globalThis.fetch = fetchBefore;
    keys.forEach((key, i) => {
      if (previous[i] === undefined) delete process.env[key];
      else process.env[key] = previous[i];
    });
  }
});
