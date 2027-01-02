import "server-only";
import { hasStorage, storage } from "@/lib/cache";
import artifact2h from "./artifacts/fog-2h-v2.json";
import artifact6h from "./artifacts/fog-6h-v2.json";
import { shadowPrediction, type ShadowPrediction } from "./fog-shadow";
import { extraFeatures } from "./fog-v2-features";
import { fetchFogInputs, type FogInputs } from "./fog-v2-inputs";
import { collectWinterEvidence } from "./winter-archive";
import type { Observation, Snapshot } from "./model";
import { explicitTafProbability } from "./mosmix-comparison";
import { researchFeatures } from "./research-features";
import { verificationIndex } from "./verification";
import { saveDecisionAudit, v1SkipReasons } from "./decision-audit";

interface Artifact {
  id: string;
  leadHours: number;
  thresholdMetres: number;
  features: string[];
  linear: {
    mean: number[];
    scale: number[];
    coefficients: number[];
    intercept: number;
  } | null;
  boosting: { base: number; trees: number[][] };
  sigmoid: { coefficient: number; intercept: number };
}
export const fogV2Models: Artifact[] = [artifact2h, artifact6h];
const hour = 3600000;
const day = 24 * hour;
const inputsKey = "krk:v2:fog-inputs";
const predictionsKey = "krk:v2:fog-v2-predictions";
const localKey = "krk:v2:fog-local";
const collectionKey = "krk:v2:fog-v2-collection";
// Keep source observations and predictions for research; none of these
// archives has an automatic expiry. The public API only scans a bounded window.
const scoredPeriod = 400 * day;

const sigmoid = (z: number) =>
  1 / (1 + Math.exp(-Math.max(-700, Math.min(700, z))));
const clippedLogit = (z: number) => {
  const p = Math.max(1e-6, Math.min(1 - 1e-6, sigmoid(z)));
  return Math.log(p / (1 - p));
};
/** Four numbers per node: feature, threshold, left, right. Feature -1 is a leaf. */
function treeValue(tree: number[], x: number[]): number {
  let node = 0;
  while (tree[node] >= 0)
    node = 4 * (x[tree[node]] <= tree[node + 1] ? tree[node + 2] : tree[node + 3]);
  return tree[node + 1];
}
export function fogV2Probability(
  model: Artifact,
  features: Record<string, number>,
): number | null {
  if (Object.keys(features).length !== model.features.length) return null;
  const x = model.features.map((name) => features[name]);
  if (!x.every(Number.isFinite)) return null;
  let boosted = model.boosting.base;
  for (const tree of model.boosting.trees) boosted += treeValue(tree, x);
  let score = clippedLogit(boosted);
  if (model.linear) {
    const { mean, scale, coefficients, intercept } = model.linear;
    let z = intercept;
    for (let i = 0; i < x.length; i++)
      z += ((x[i] - mean[i]) / scale[i]) * coefficients[i];
    score = (score + clippedLogit(z)) / 2;
  }
  return sigmoid(model.sigmoid.coefficient * score + model.sigmoid.intercept);
}
export interface FogV2Prediction {
  id: string;
  modelId: string;
  leadHours: number;
  recordedAt: string;
  observedAt: string;
  target: string;
  modelProbability: number;
  v1Probability: number | null;
  tafProbability: number | null;
  tafIssueAt: string | null;
  persistenceProbability: 0 | 1;
  features: Record<string, number>;
}
export interface FogV2Attempt {
  modelId: string;
  leadHours: number;
  status: "predicted" | "skipped";
  reason?: string;
  missing?: string[];
  prediction?: FogV2Prediction;
}
/** Research forecasts. They never change the public weather assessment. */
export function fogV2Predictions(
  snapshot: Snapshot,
  inputs: Pick<FogInputs, "near" | "synop">,
  recordedAt: string,
): { predictions: FogV2Prediction[]; missing: string[]; v1: ShadowPrediction | null; attempts: FogV2Attempt[] } {
  // v1 already checks that METAR is fresh and its 24 h history is complete.
  const v1 = shadowPrediction(snapshot, recordedAt);
  const attempts: FogV2Attempt[] = [];
  const stop = (missing: string[], reason: string) => {
    for (const model of fogV2Models)
      if (!attempts.some((attempt) => attempt.modelId === model.id))
        attempts.push({ modelId: model.id, leadHours: model.leadHours, status: "skipped", reason, missing });
    return { predictions: [], missing, v1, attempts };
  };
  const o = snapshot.observed;
  if (!v1 || !o) return stop(["EPKK"], "v1_preconditions_or_epkk_missing");
  const observed = Date.parse(o.at);
  const recorded = Date.parse(recordedAt);
  const unique = new Map<string, Observation>();
  for (const past of snapshot.history)
    if (Date.parse(past.at) < observed && !unique.has(past.at))
      unique.set(past.at, past);
  const history = [...unique.values()]
    .sort((a, b) => Date.parse(a.at) - Date.parse(b.at))
    .slice(-100);
  const predictions: FogV2Prediction[] = [];
  let missing: string[] = [];
  for (const model of fogV2Models) {
    const base = researchFeatures(o, history, model.leadHours, true);
    if (!base) return stop(["EPKK"], "base_features_unavailable");
    const extra = extraFeatures(
      base,
      observed,
      model.leadHours,
      inputs.near,
      inputs.synop,
    );
    missing = extra.missing;
    // Training had almost no gaps, so a guess with missing stations is unverified.
    if (missing.length) return stop(missing, "required_station_missing");
    const features = { ...base, ...extra.features };
    const probability = fogV2Probability(model, features);
    if (probability === null) return stop(["schema"], "model_or_features_invalid");
    const target = observed + model.leadHours * hour;
    const taf =
      snapshot.sources.taf.state === "fresh" &&
      snapshot.taf &&
      Number.isFinite(Date.parse(snapshot.sources.taf.fetchedAt ?? "")) &&
      Date.parse(snapshot.taf.issued) <= Date.parse(snapshot.sources.taf.fetchedAt!) &&
      Date.parse(snapshot.sources.taf.fetchedAt!) <= recorded &&
      Date.parse(snapshot.taf.end) > target
        ? snapshot.taf
        : null;
    const period = taf
      ? snapshot.forecast.find(
          (p) =>
            p.source === "TAF" &&
            Date.parse(p.start) <= target &&
            Date.parse(p.end) > target,
        )
      : null;
    const prediction: FogV2Prediction = {
      id: `${model.id}:${Math.floor(recorded / hour)}`,
      modelId: model.id,
      leadHours: model.leadHours,
      recordedAt,
      observedAt: o.at,
      target: new Date(target).toISOString(),
      modelProbability: probability,
      v1Probability: model.leadHours === 2 ? v1.modelProbability : null,
      tafProbability: period
        ? explicitTafProbability(period, model.thresholdMetres)
        : null,
      tafIssueAt: taf?.issued ?? null,
      persistenceProbability: v1.persistenceProbability,
      features,
    };
    predictions.push(prediction);
    attempts.push({ modelId: model.id, leadHours: model.leadHours, status: "predicted", prediction });
  }
  return { predictions, missing, v1, attempts };
}
/** Saves raw inputs first, then freezes at most one forecast per model and hour. */
export async function collectFogV2(snapshot: Snapshot) {
  if (!hasStorage()) throw new Error("History storage unavailable");
  let stage = "fetch_inputs";
  const failureContext: Record<string, unknown> = {};
  try {
    const inputs = await fetchFogInputs();
    // Reuse the same IMGW request. A failure in the experimental archive does
    // not block the established fog research or any passenger notification.
    const winter = await collectWinterEvidence(snapshot, inputs)
      .then((result) => ({ status: result.stored ? "stored" : "duplicate", id: result.id, errorType: null }))
      .catch((error: unknown) => {
        console.error("Winter precipitation research failed", error);
        return { status: "failed", id: null, errorType: error instanceof Error ? error.name : "UnknownError" };
      });
    failureContext.winter = winter;
    stage = "archive_inputs";
    failureContext.inputs = inputs;
    const now = Date.parse(inputs.recordedAt);
    const { local, ...known } = inputs;
    await storage("ZADD", inputsKey, now, JSON.stringify(known));
    if (local.length)
      await storage(
        "ZADD",
        localKey,
        now,
        JSON.stringify({ recordedAt: inputs.recordedAt, local }),
      );
    const saved = await storage<string[]>(
      "ZRANGEBYSCORE",
      inputsKey,
      now - 7 * hour,
      now,
    );
    // Later downloads win, so a corrected SYNOP replaces the earlier value.
    const synop = new Map<string, FogInputs["synop"][number]>();
    for (const entry of saved.map((s) => JSON.parse(s) as Pick<FogInputs, "synop">))
      for (const report of entry.synop)
        synop.set(`${report.station} ${report.at}`, report);
    stage = "evaluate";
    failureContext.inputs = { ...inputs, synop: [...synop.values()] };
    const { predictions, missing, v1, attempts } = fogV2Predictions(
      snapshot,
      { near: inputs.near, synop: [...synop.values()] },
      inputs.recordedAt,
    );
    failureContext.v1Comparison = v1;
    failureContext.predictions = predictions;
    failureContext.attempts = attempts;
    failureContext.missing = missing;
    stage = "archive_predictions";
    const stored: Record<string, boolean> = {};
    failureContext.stored = stored;
    for (const p of predictions) {
      const inserted = await storage<number>(
        "EVAL",
        "if redis.call('EXISTS',KEYS[1]) == 0 then redis.call('ZADD',KEYS[2],ARGV[1],ARGV[2]); redis.call('SET',KEYS[1],'1'); return 1 end return 0",
        2,
        `krk:v2:fog-v2-prediction:${p.id}`,
        predictionsKey,
        Date.parse(p.recordedAt),
        JSON.stringify(p),
      );
      stored[p.modelId] = inserted === 1;
    }
    // Store the exact vectors used by inference, and the inputs available at the time.
    await saveDecisionAudit("fog-v2", inputs.recordedAt, snapshot, {
      inputs: { recordedAt: inputs.recordedAt, near: inputs.near, synop: [...synop.values()], local: inputs.local, failed: inputs.failed },
      v1Comparison: v1 ? { status: "predicted", prediction: v1 } : { status: "skipped", reasons: v1SkipReasons(snapshot, inputs.recordedAt) },
      winter,
      decisions: attempts.map((attempt) => attempt.status === "predicted"
        ? { ...attempt, stored: stored[attempt.modelId] ?? false }
        : attempt),
    }).catch((error) => console.error("Fog v2 decision audit failed", error));
    stage = "archive_status";
    const result = { predictions: predictions.length, missing, failed: inputs.failed };
    await storage("ZADD", collectionKey, now, JSON.stringify({ recordedAt: inputs.recordedAt, ...result }));
    await Promise.all([inputsKey, localKey, predictionsKey, collectionKey].map((key) => storage("PERSIST", key)));
    return result;
  } catch (error) {
    await saveDecisionAudit("fog-v2", new Date().toISOString(), snapshot, {
      status: "failed", stage, reason: "collection_or_inference_failed",
      errorType: error instanceof Error ? error.name : "UnknownError", ...failureContext,
    }).catch((auditError) => console.error("Fog v2 failure audit failed", auditError));
    throw error;
  }
}

const emptyScore = () => ({
  samples: 0,
  fogReadings: 0,
  brier: null as number | null,
  hits: 0,
  misses: 0,
  falseAlarms: 0,
});
type Score = ReturnType<typeof emptyScore>;
function add(score: Score, p: number, outcome: 0 | 1) {
  const sum = (score.brier ?? 0) * score.samples + (p - outcome) ** 2;
  score.samples++;
  score.fogReadings += outcome;
  score.brier = sum / score.samples;
  if (outcome) {
    if (p >= 0.3) score.hits++;
    else score.misses++;
  } else if (p >= 0.3) score.falseAlarms++;
}
const sources = ["model", "v1", "taf", "persistence"] as const;
/** Every source is scored on the same hours; a missing TAF number is not zero. */
export function evaluateFogV2(
  predictions: FogV2Prediction[],
  observations: Observation[],
  now = Date.now(),
) {
  const verify = verificationIndex(observations, now);
  return fogV2Models.map((model) => {
    const scores = () =>
      Object.fromEntries(sources.map((s) => [s, emptyScore()])) as Record<
        (typeof sources)[number],
        Score
      >;
    const result = {
      modelId: model.id,
      leadHours: model.leadHours,
      thresholdMetres: model.thresholdMetres,
      alarmThreshold: 0.3,
      matched: 0,
      all: { model: emptyScore(), v1: emptyScore(), persistence: emptyScore() },
      allCurrentlyClear: { model: emptyScore(), v1: emptyScore(), persistence: emptyScore() },
      paired: scores(),
      currentlyClear: scores(),
    };
    const seen = new Set<string>();
    const ordered = predictions
      .filter((p) => p.modelId === model.id)
      .sort((a, b) => Date.parse(a.recordedAt) - Date.parse(b.recordedAt));
    for (const p of ordered) {
      const target = Date.parse(p.target);
      const observed = Date.parse(p.observedAt);
      const recorded = Date.parse(p.recordedAt);
      if (
        seen.has(p.id) ||
        target !== observed + model.leadHours * hour ||
        recorded < observed ||
        recorded - observed > 45 * 60000 ||
        target > now - 20 * 60000
      )
        continue;
      seen.add(p.id);
      const verifying = verify(target);
      if (!verifying) continue;
      result.matched++;
      const outcome =
        verifying.conditions.visibility! < model.thresholdMetres ? 1 : 0;
      const values = {
        model: p.modelProbability,
        v1: p.v1Probability,
        taf: p.tafProbability,
        persistence: p.persistenceProbability,
      };
      for (const source of ["model", "v1", "persistence"] as const) {
        const value = values[source];
        if (value !== null && Number.isFinite(value) && value >= 0 && value <= 1) {
          add(result.all[source], value, outcome);
          if (!p.persistenceProbability) add(result.allCurrentlyClear[source], value, outcome);
        }
      }
      if (values.taf === null || (model.leadHours === 2 && values.v1 === null))
        continue;
      for (const source of sources) {
        const value = values[source];
        if (value === null) continue;
        add(result.paired[source], value, outcome);
        if (!p.persistenceProbability)
          add(result.currentlyClear[source], value, outcome);
      }
    }
    return result;
  });
}
export async function getFogV2Quality(now = Date.now()) {
  const emptyHealth = { available: false, lastRecordedAt: null, last24h: null, predictionsLast24h: null, latest: null };
  if (!hasStorage()) return { available: false, models: evaluateFogV2([], [], now), collection: emptyHealth };
  const [predictions, observations, last, count, predictionCount] = await Promise.allSettled([
    storage<string[]>("ZRANGEBYSCORE", predictionsKey, now - scoredPeriod, "+inf"),
    storage<string[]>("ZRANGEBYSCORE", "krk:v2:observations", now - scoredPeriod - 24 * hour, "+inf"),
    storage<string[]>("ZREVRANGE", collectionKey, 0, 0),
    storage<number>("ZCOUNT", collectionKey, now - day, now),
    storage<number>("ZCOUNT", predictionsKey, now - day, now),
  ]);
  let collection = emptyHealth as { available: boolean; lastRecordedAt: string | null; last24h: number | null; predictionsLast24h: number | null; latest: { predictions: number; missing: string[]; failed: string[] } | null };
  if (last.status === "fulfilled" && count.status === "fulfilled" && predictionCount.status === "fulfilled") {
    try {
      const latest = last.value.length ? JSON.parse(last.value[0]) : null;
      collection = { available: true, lastRecordedAt: latest?.recordedAt ?? null, last24h: count.value,
        predictionsLast24h: predictionCount.value, latest: latest && { predictions: latest.predictions, missing: latest.missing, failed: latest.failed } };
    } catch { /* Report health as unavailable without hiding the scores. */ }
  }
  if (predictions.status !== "fulfilled" || observations.status !== "fulfilled")
    return { available: false, models: evaluateFogV2([], [], now), collection };
  try {
    return { available: true, models: evaluateFogV2(
      predictions.value.map((s) => JSON.parse(s) as FogV2Prediction),
      observations.value.map((s) => JSON.parse(s) as Observation), now), collection };
  } catch {
    return { available: false, models: evaluateFogV2([], [], now), collection };
  }
}
