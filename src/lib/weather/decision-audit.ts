import "server-only";
import { createHash, randomUUID } from "node:crypto";
import { gzipSync } from "node:zlib";
import { hasStorage, storage } from "@/lib/cache";
import type { Snapshot, Observation } from "./model";
import { researchFeatures } from "./research-features";
import artifactV1 from "./artifacts/fog-2h-v1.json";
import artifact2h from "./artifacts/fog-2h-v2.json";
import artifact6h from "./artifacts/fog-6h-v2.json";

export const decisionAuditKey = "krk:v2:decision-audit";
type Phase = "weather-and-v1" | "fog-v2";
const fingerprint = (model: { id: string; featuresSha256?: string; baseFeaturesSha256?: string; extraFeaturesSha256?: string }) => ({
  id: model.id,
  // Hash the JSON serialization, whose representation is stated explicitly.
  jsonSha256: createHash("sha256").update(JSON.stringify(model)).digest("hex"),
  featureHashes: {
    base: model.featuresSha256 ?? model.baseFeaturesSha256 ?? null,
    extra: model.extraFeaturesSha256 ?? null,
  },
});
const models = [fingerprint(artifactV1), fingerprint(artifact2h), fingerprint(artifact6h)];

/** Explain rejected v1 inputs without manufacturing a prediction. */
export function v1SkipReasons(snapshot: Snapshot, recordedAt: string): string[] {
  const reasons: string[] = [];
  const report = snapshot.observed;
  const observed = Date.parse(report?.at ?? ""), recorded = Date.parse(recordedAt), generated = Date.parse(snapshot.generatedAt);
  if (snapshot.sources.metar.state !== "fresh") reasons.push("metar_not_fresh");
  if (!report) reasons.push("metar_missing");
  if (![observed, recorded, generated].every(Number.isFinite) || generated > recorded || observed > recorded)
    reasons.push("invalid_chronology");
  else if (recorded - observed > 45 * 60000) reasons.push("metar_older_than_45_minutes");
  if (report) {
    const c = report.conditions;
    if (c.visibility === null || !Number.isFinite(c.visibility) || c.visibility < 0) reasons.push("visibility_missing");
    if (c.temperature === null) reasons.push("temperature_missing");
    if (c.dewpoint === null) reasons.push("dewpoint_missing");
    if (!c.wind) reasons.push("wind_missing");
    if (Number.isFinite(observed)) {
      const unique = new Map<string, Observation>();
      for (const past of snapshot.history)
        if (Date.parse(past.at) < observed && !unique.has(past.at)) unique.set(past.at, past);
      const history = [...unique.values()].sort((a, b) => Date.parse(a.at) - Date.parse(b.at)).slice(-100);
      const f = researchFeatures(report, history, 2, true);
      if (!f) reasons.push("features_unavailable");
      else {
        if (f.windowIncomplete6h !== 0 || f.windowCoverage6h < 0.8) reasons.push("history_6h_incomplete");
        if (f.windowIncomplete24h !== 0 || f.windowCoverage24h < 0.8) reasons.push("history_24h_incomplete");
      }
    }
  }
  return reasons.length ? reasons : ["model_or_features_invalid"];
}

/** An append-only, compressed weather audit. Never includes request or device data. */
export async function saveDecisionAudit(
  phase: Phase,
  recordedAt: string,
  snapshot: Snapshot,
  details: Record<string, unknown>,
) {
  if (!hasStorage()) throw new Error("Decision audit storage unavailable");
  if (!Number.isFinite(Date.parse(recordedAt))) throw new Error("Invalid decision timestamp");
  const loggedAt = new Date().toISOString();
  const fullWeather = {
    version: snapshot.version,
    generatedAt: snapshot.generatedAt,
    observed: snapshot.observed,
    history: snapshot.history,
    forecast: snapshot.forecast,
    current: snapshot.current,
    sources: snapshot.sources,
    taf: snapshot.taf,
    ensemble: snapshot.ensemble,
    fogSignal: snapshot.fogSignal,
    // The text of a warning is only for the screen.
    warnings: (snapshot.warnings ?? []).map(({ event, degree, from, to }) => ({ event, degree, from, to })),
  };
  const snapshotSha256 = createHash("sha256").update(JSON.stringify(fullWeather)).digest("hex");
  const weather = phase === "weather-and-v1" ? fullWeather : {
    // The full snapshot is stored in the weather-and-v1 event for this run.
    generatedAt: snapshot.generatedAt,
    observed: snapshot.observed,
    sources: snapshot.sources,
    taf: snapshot.taf,
  };
  const payload = JSON.stringify({
    schema: 1, phase, recordedAt, loggedAt, snapshotSha256,
    software: { gitCommit: process.env.VERCEL_GIT_COMMIT_SHA || null, node: process.version },
    models, weather, details,
  });
  const bytes = Buffer.from(payload, "utf8");
  const envelope = {
    schema: 1, id: randomUUID(), phase, recordedAt, loggedAt,
    snapshotGeneratedAt: snapshot.generatedAt, snapshotSha256,
    encoding: "gzip+base64",
    sha256: createHash("sha256").update(bytes).digest("hex"),
    data: gzipSync(bytes, { level: 6 }).toString("base64"),
  };
  const serialized = JSON.stringify(envelope);
  try {
    await storage("ZADD", decisionAuditKey, Date.parse(loggedAt), serialized);
  } catch {
    // The first write may have succeeded despite a lost response: retry the
    // exact same member, so Redis does not record a duplicate.
    await storage("ZADD", decisionAuditKey, Date.parse(loggedAt), serialized);
  }
  // Remove an old TTL if one was set by an earlier deployment; never delete data.
  await storage("PERSIST", decisionAuditKey);
}

export async function getDecisionAuditHealth(now = Date.now()) {
  const empty = { available: false, lastRecordedAt: null, last24h: null };
  if (!hasStorage()) return empty;
  try {
    const [last, count] = await Promise.all([
      storage<string[]>("ZREVRANGE", decisionAuditKey, 0, 0),
      storage<number>("ZCOUNT", decisionAuditKey, now - 86400000, now),
    ]);
    const latest = last.length ? JSON.parse(last[0]) as { loggedAt?: string } : null;
    return { available: true, lastRecordedAt: latest?.loggedAt ?? null, last24h: count };
  } catch { return empty; }
}
