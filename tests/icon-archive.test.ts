import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { collectIconEu, iconRunsFromListing } from "../src/lib/weather/icon-archive";
import { iconArchiveKey } from "../src/lib/weather/icon-comparison";

const sample = Date.parse("2027-01-02T17:05:00Z"), issued = "2027-01-02T15:00:00.000Z";
const listing = '<a href="2027-01-02T15%3A00/">15</a><a href="2027-01-02T12%3A00/">12</a><a href="2099-01-01T00%3A00/">future</a>';
const files = Object.fromEntries([["T_2M", "icon-eu-t2m.grib2"], ["TD_2M", "icon-eu-td2m.grib2"], ["WW", "icon-eu-ww.grib2"]].map(([key, name]) => [key, readFileSync(new URL(`./fixtures/${name}`, import.meta.url))]));
function withStep(bytes: Buffer, hours: number) {
  const b = Buffer.from(bytes); let offset = 16;
  while (offset < b.length - 4) {
    const len = b.readUInt32BE(offset);
    if (b[offset + 4] === 4) { b.writeUInt32BE(hours * 60, offset + 18); return b; }
    offset += len;
  }
  throw Error("Missing fixture section");
}

test("ICON listing ignores invalid, future and stale runs", () => {
  assert.deepEqual(iconRunsFromListing(listing, sample), [issued, "2027-01-02T12:00:00.000Z"]);
  assert.deepEqual(iconRunsFromListing(listing, sample + 36 * 3600000), []);
});
test("ICON archive stores one issued run with real receipt time and raw points, and ignores duplicate calls", async () => {
  const oldFetch = globalThis.fetch, oldNow = Date.now, oldUrl = process.env.UPSTASH_REDIS_REST_URL, oldToken = process.env.UPSTASH_REDIS_REST_TOKEN;
  process.env.UPSTASH_REDIS_REST_URL = "https://redis.example"; process.env.UPSTASH_REDIS_REST_TOKEN = "fixture"; Date.now = () => sample;
  const stored: string[] = [], locks = new Set<string>(); let dwdRequests = 0;
  globalThis.fetch = async (input, init) => {
    const url = String(input);
    if (url === "https://redis.example") {
      const command = JSON.parse(String(init?.body)) as (string | number)[];
      if (command[0] === "EXISTS") return Response.json({ result: Number(locks.has(String(command[1]))) });
      if (command[0] === "SET") { const key = String(command[1]); if (locks.has(key)) return Response.json({result:null}); locks.add(key); return Response.json({result:"OK"}); }
      if (command[0] === "EVAL") { locks.add(String(command[3])); assert.equal(command[4], iconArchiveKey); stored.push(String(command[6])); return Response.json({result:1}); }
      if (command[0] === "ZADD") { assert.equal(command[1], "krk:v2:icon-eu-attempts"); return Response.json({result:1}); }
      if (command[0] === "PERSIST") return Response.json({result:1});
      throw Error("Unexpected storage command");
    }
    dwdRequests++;
    if (url.endsWith("/T_2M/r/")) return new Response(listing);
    const m = /\/p\/(T_2M|TD_2M|WW)\/r\/[^/]+\/s\/PT(\d{3})H00M\.grib2$/.exec(url);
    if (!m) throw Error(`Unexpected request: ${url}`);
    return new Response(withStep(files[m[1]], Number(m[2])));
  };
  try {
    assert.deepEqual(await collectIconEu(), {status:"saved",issued});
    const run = JSON.parse(stored[0]);
    assert.equal(run.issued, issued); assert.equal(run.recordedAt, new Date(sample).toISOString());
    assert.equal(run.time.length,4); assert.equal(run.rawValues.T_2M[0],275.7064666748047);
    assert.equal(run.values.visibilityM[0],null); assert.equal(run.values.weatherCode[0],3);
    assert.equal(run.time[0],"2027-01-02T21:00:00.000Z");
    assert.equal((await collectIconEu()).status,"already_saved");
    assert.equal(stored.length,1); assert.equal(dwdRequests,14); // 12 grids and two listings.
  } finally {
    globalThis.fetch = oldFetch; Date.now = oldNow;
    if (oldUrl === undefined) delete process.env.UPSTASH_REDIS_REST_URL; else process.env.UPSTASH_REDIS_REST_URL = oldUrl;
    if (oldToken === undefined) delete process.env.UPSTASH_REDIS_REST_TOKEN; else process.env.UPSTASH_REDIS_REST_TOKEN = oldToken;
  }
});
test("incomplete ICON data never creates a partial run and records the failed stage", async () => {
  const oldFetch = globalThis.fetch, oldNow = Date.now, oldUrl = process.env.UPSTASH_REDIS_REST_URL, oldToken = process.env.UPSTASH_REDIS_REST_TOKEN;
  process.env.UPSTASH_REDIS_REST_URL = "https://redis.example"; process.env.UPSTASH_REDIS_REST_TOKEN = "fixture"; Date.now = () => sample;
  const commands: (string | number)[][] = [];
  globalThis.fetch = async (input, init) => {
    if (String(input) !== "https://redis.example") return String(input).endsWith("/T_2M/r/") ? new Response(listing) : new Response("missing", { status: 404 });
    const c = JSON.parse(String(init?.body)) as (string | number)[]; commands.push(c);
    return Response.json({result:c[0] === "EXISTS" ? 0 : c[0] === "SET" ? "OK" : 1});
  };
  try {
    await assert.rejects(collectIconEu());
    assert.equal(commands.some((c) => c[0] === "EVAL"), false);
    const attempt = commands.find((c) => c[0] === "ZADD");
    assert.ok(attempt); const saved = JSON.parse(String(attempt[3]));
    assert.equal(saved.status, "failed"); assert.equal(saved.stage, "fetch_and_decode"); assert.equal(saved.issued, issued);
  } finally {
    globalThis.fetch = oldFetch; Date.now = oldNow;
    if (oldUrl === undefined) delete process.env.UPSTASH_REDIS_REST_URL; else process.env.UPSTASH_REDIS_REST_URL = oldUrl;
    if (oldToken === undefined) delete process.env.UPSTASH_REDIS_REST_TOKEN; else process.env.UPSTASH_REDIS_REST_TOKEN = oldToken;
  }
});
