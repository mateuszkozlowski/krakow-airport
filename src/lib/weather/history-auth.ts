import "server-only";
import { randomUUID, timingSafeEqual } from "node:crypto";
import { createRemoteJWKSet, jwtVerify, type JWTVerifyGetKey } from "jose";

// A short-lived token is issued by GitHub only to this scheduled workflow.
// This grants access to the history collector, not notifications or publishing.
export const historyAudience = "https://www.krk.flights/api/weather/history-collect";
const githubKeys = createRemoteJWKSet(
  new URL("https://token.actions.githubusercontent.com/.well-known/jwks"),
  { timeoutDuration: 4000, cooldownDuration: 30000, cacheMaxAge: 3600000 },
);

export async function verifyHistoryWorkflow(
  authorization: string | null,
  key: JWTVerifyGetKey = githubKeys,
  now = new Date(),
): Promise<{ runId: string } | null> {
  const match = /^Bearer ([A-Za-z0-9._-]{1,8192})$/.exec(authorization ?? "");
  if (!match) return null;
  try {
    const { payload } = await jwtVerify(match[1], key, {
      issuer: "https://token.actions.githubusercontent.com",
      audience: historyAudience,
      algorithms: ["RS256"],
      requiredClaims: ["exp", "iat", "nbf", "jti", "sub"],
      maxTokenAge: "10m",
      clockTolerance: 15,
      currentDate: now,
    });
    if (
      payload.repository_id !== "901022027" ||
      payload.repository_owner_id !== "9267918" ||
      payload.repository !== "mateuszkozlowski/krakow-airport" ||
      payload.ref !== "refs/heads/main" ||
      ![
        "repo:mateuszkozlowski/krakow-airport:ref:refs/heads/main",
        "repo:mateuszkozlowski@9267918/krakow-airport@901022027:ref:refs/heads/main",
      ].includes(payload.sub ?? "") ||
      payload.workflow_ref !== "mateuszkozlowski/krakow-airport/.github/workflows/weather-history.yml@refs/heads/main" ||
      payload.event_name !== "schedule" ||
      payload.runner_environment !== "github-hosted" ||
      typeof payload.run_id !== "string" || !/^\d{1,24}$/.test(payload.run_id)
    ) return null;
    return { runId: payload.run_id };
  } catch {
    return null;
  }
}

// Vercel Cron and external schedulers send CRON_SECRET. Like the workflow token,
// it only opens the history collector here, not notifications or publishing.
export async function verifyCronSecret(
  authorization: string | null,
): Promise<{ runId: string } | null> {
  const secret = process.env.CRON_SECRET;
  if (!secret) return null;
  const actual = Buffer.from(authorization ?? "");
  const expected = Buffer.from(`Bearer ${secret}`);
  return actual.length === expected.length && timingSafeEqual(actual, expected)
    ? { runId: `cron-${randomUUID()}` }
    : null;
}
