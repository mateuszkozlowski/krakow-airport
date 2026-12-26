import { test } from "node:test";
import assert from "node:assert/strict";
import { generateKeyPair, SignJWT, type JWTVerifyGetKey } from "jose";
import { historyAudience, verifyCronSecret, verifyHistoryWorkflow } from "../src/lib/weather/history-auth";
import { collectScheduledHistory } from "../src/lib/weather/history-collector";
import { GET, POST } from "../src/app/api/weather/history-collect/route";
import type { Snapshot } from "../src/lib/weather/model";

const current = Math.floor(Date.now() / 1000);
const claims = {
  repository_id: "901022027",
  repository_owner_id: "9267918",
  repository: "mateuszkozlowski/krakow-airport",
  ref: "refs/heads/main",
  workflow_ref: "mateuszkozlowski/krakow-airport/.github/workflows/weather-history.yml@refs/heads/main",
  event_name: "schedule",
  runner_environment: "github-hosted",
  run_id: "123456789",
};
const subject = "repo:mateuszkozlowski/krakow-airport:ref:refs/heads/main";
async function issued(overrides: Record<string, unknown> = {}, options: { audience?: string; issuer?: string; subject?: string; time?: number } = {}) {
  const { privateKey, publicKey } = await generateKeyPair("RS256", { extractable: true });
  const now = options.time ?? current;
  const token = await new SignJWT({ ...claims, ...overrides })
    .setProtectedHeader({ alg: "RS256", kid: "test" })
    .setIssuer(options.issuer ?? "https://token.actions.githubusercontent.com")
    .setAudience(options.audience ?? historyAudience)
    .setSubject(options.subject ?? subject)
    .setIssuedAt(now).setNotBefore(now - 1).setExpirationTime(now + 300).setJti("test-token")
    .sign(privateKey);
  return { token, key: (async () => publicKey) as JWTVerifyGetKey };
}

test("history scheduler accepts only a valid token from the intended scheduled main-branch workflow", async () => {
  const valid = await issued();
  assert.deepEqual(await verifyHistoryWorkflow(`Bearer ${valid.token}`, valid.key), { runId: claims.run_id });
  const immutable = await issued({}, { subject: "repo:mateuszkozlowski@9267918/krakow-airport@901022027:ref:refs/heads/main" });
  assert.deepEqual(await verifyHistoryWorkflow(`Bearer ${immutable.token}`, immutable.key), { runId: claims.run_id });
  const cases: Array<[Record<string, unknown>, Parameters<typeof issued>[1]]> = [
    [{ repository_id: "1" }, {}], [{ repository_owner_id: "1" }, {}],
    [{ repository: "other/repo" }, {}], [{ ref: "refs/heads/other" }, {}],
    [{ workflow_ref: "mateuszkozlowski/krakow-airport/.github/workflows/other.yml@refs/heads/main" }, {}],
    [{ event_name: "pull_request" }, {}], [{ event_name: "workflow_dispatch" }, {}], [{ runner_environment: "self-hosted" }, {}],
    [{ run_id: "invalid" }, {}], [{}, { audience: "wrong" }], [{}, { issuer: "https://other.invalid" }],
    [{}, { subject: "wrong" }], [{}, { time: current - 1000 }], [{}, { time: current + 1000 }],
  ];
  for (const [payload, options] of cases) {
    const item = await issued(payload, options);
    assert.equal(await verifyHistoryWorkflow(`Bearer ${item.token}`, item.key), null, JSON.stringify([payload, options]));
  }
  assert.equal(await verifyHistoryWorkflow(`Bearer ${valid.token}x`, valid.key), null);
  assert.equal(await verifyHistoryWorkflow(null, valid.key), null);
  assert.equal(await verifyHistoryWorkflow(`Bearer ${"x".repeat(9000)}`, valid.key), null);
  assert.equal((await POST(new Request(historyAudience, { method: "POST" }))).status, 401);
});

test("a scheduler with CRON_SECRET may collect history, nobody else", async () => {
  const before = process.env.CRON_SECRET;
  try {
    delete process.env.CRON_SECRET;
    assert.equal(await verifyCronSecret("Bearer undefined"), null);
    process.env.CRON_SECRET = "test-value";
    assert.match((await verifyCronSecret("Bearer test-value"))!.runId, /^cron-/);
    for (const wrong of [null, "", "test-value", "Bearer test-valuE", "Bearer test-value1"])
      assert.equal(await verifyCronSecret(wrong), null);
    assert.equal((await GET(new Request(historyAudience))).status, 401);
  } finally {
    if (before === undefined) delete process.env.CRON_SECRET;
    else process.env.CRON_SECRET = before;
  }
});

test("history-only collection is idempotent and retries failures without external side effects", async () => {
  const snapshot = { sources: { metar: { state: "fresh" }, taf: { state: "fresh" } } } as Snapshot;
  const calls: string[] = [], locks = new Map<string, string>();
  let fail = false, enabled = true, authorized = true;
  const deps = {
    verify: async () => authorized ? { runId: "123" } : null,
    hasStorage: () => enabled,
    storage: async <T>(...args: (string | number)[]): Promise<T> => {
      calls.push(String(args[0]));
      if (args[0] === "SET") {
        if (locks.has(String(args[1]))) return null as T;
        locks.set(String(args[1]), String(args[2])); return "OK" as T;
      }
      if (args[0] === "EVAL" && locks.get(String(args[3])) === args[4]) locks.delete(String(args[3]));
      return 1 as T;
    },
    getWeather: async (options?: { aviationOnly?: boolean }) => { assert.equal(options?.aviationOnly, true); calls.push("weather"); if (fail) throw Error("outage"); return snapshot; },
    collect: async () => { calls.push("collect"); },
    now: () => 1800000,
  };
  const request = new Request(historyAudience, { method: "POST" });
  authorized = false;
  assert.equal((await collectScheduledHistory(request, deps)).status, 401);
  assert.equal(calls.length, 0);
  authorized = true; enabled = false;
  assert.equal((await collectScheduledHistory(request, deps)).status, 503);
  enabled = true;
  fail = true;
  assert.equal((await collectScheduledHistory(request, deps)).status, 503);
  fail = false;
  assert.equal((await collectScheduledHistory(request, deps)).status, 200);
  assert.deepEqual(await (await collectScheduledHistory(request, deps)).json(), { collected: false, reason: "already collected" });
  assert.equal(calls.filter((x) => x === "collect").length, 1);
  assert.deepEqual(calls, ["SET", "weather", "EVAL", "SET", "weather", "collect", "SET"]);
});
