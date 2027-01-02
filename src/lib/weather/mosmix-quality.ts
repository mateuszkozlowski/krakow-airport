import "server-only";
import { hasStorage, storage } from "@/lib/cache";
import { collectionKey, comparisonKey } from "./history";
import { mosmixArchiveKey } from "./mosmix-archive";
import {
  evaluateMosmix,
  type ComparisonRecord,
  type MosmixArchive,
} from "./mosmix-comparison";
import type { Observation } from "./model";
import { forecastDiagnostics } from "./forecast-diagnostics";
import { getSourceQuality } from "./source-quality";
import { compareIcon, iconArchiveKey, iconAttemptsKey, type IconRun } from "./icon-comparison";

const retention = 400 * 86400000;
export async function getMosmixQuality(now = Date.now()) {
  const empty = { available: false, ...evaluateMosmix([], [], [], now) };
  const unavailable: {
    available: boolean;
    lastRecordedAt: string | null;
    last24h: number | null;
  } = { available: false, lastRecordedAt: null, last24h: null };
  if (!hasStorage())
    return {
      collection: unavailable,
      mosmixComparison: empty,
      sourceHealth: await getSourceQuality(now),
      forecastDiagnostics: {
        available: false,
        ...forecastDiagnostics([], [], [], now),
      },
      iconEu: { available: false, lastRecordedAt: null, runsLast24h: null, latestAttempt: null, horizons: compareIcon([], [], [], [], now) },
    };
  const [last, count, obs, predictions, mosmix, icon, iconLast, iconCount, iconAttempt] = await Promise.allSettled([
    storage<string[]>("ZREVRANGE", collectionKey, 0, 0, "WITHSCORES"),
    storage<number>("ZCOUNT", collectionKey, now - 86400000, now),
    storage<string[]>(
      "ZRANGEBYSCORE",
      "krk:v2:observations",
      now - retention,
      "+inf",
    ),
    storage<string[]>("ZRANGEBYSCORE", comparisonKey, now - retention, "+inf"),
    storage<string[]>(
      "ZRANGEBYSCORE",
      mosmixArchiveKey,
      now - retention,
      "+inf",
    ),
    storage<string[]>("ZRANGEBYSCORE", iconArchiveKey, now - retention, "+inf"),
    storage<string[]>("ZREVRANGE", iconArchiveKey, 0, 0, "WITHSCORES"),
    storage<number>("ZCOUNT", iconArchiveKey, now - 86400000, now),
    storage<string[]>("ZREVRANGE", iconAttemptsKey, 0, 0),
  ]);
  let collection = unavailable;
  if (last.status === "fulfilled" && count.status === "fulfilled") {
    const time = Number(last.value[1]);
    collection = {
      available: true,
      lastRecordedAt:
        last.value.length > 1 && Number.isFinite(time)
          ? new Date(time).toISOString()
          : null,
      last24h: count.value,
    };
  }
  let comparison = empty;
  let diagnostics = {
    available: false,
    ...forecastDiagnostics([], [], [], now),
  };
  const iconEu: { available: boolean; lastRecordedAt: string | null; runsLast24h: number | null; latestAttempt: { recordedAt: string; status: string; stage: string; issued: string | null; errorType: string | null } | null; horizons: ReturnType<typeof compareIcon> } = {
    available: false, lastRecordedAt: null, runsLast24h: null, latestAttempt: null, horizons: compareIcon([], [], [], [], now),
  };
  if (iconAttempt.status === "fulfilled" && iconAttempt.value.length) {
    try { iconEu.latestAttempt = JSON.parse(iconAttempt.value[0]); } catch { /* Leave unavailable. */ }
  }
  if (iconLast.status === "fulfilled" && iconCount.status === "fulfilled") {
    const time = Number(iconLast.value[1]);
    iconEu.available = icon.status === "fulfilled" && obs.status === "fulfilled" && predictions.status === "fulfilled" && mosmix.status === "fulfilled";
    iconEu.lastRecordedAt = iconLast.value.length > 1 && Number.isFinite(time) ? new Date(time).toISOString() : null;
    iconEu.runsLast24h = iconCount.value;
  }
  if (
    obs.status === "fulfilled" &&
    predictions.status === "fulfilled" &&
    mosmix.status === "fulfilled"
  ) {
    try {
      diagnostics = {
        available: true,
        ...forecastDiagnostics(
          predictions.value.map((s) => JSON.parse(s) as ComparisonRecord),
          mosmix.value.map((s) => JSON.parse(s) as MosmixArchive),
          obs.value.map((s) => JSON.parse(s) as Observation),
          now,
        ),
      };
      comparison = {
        available: true,
        ...evaluateMosmix(
          predictions.value.map((s) => JSON.parse(s) as ComparisonRecord),
          mosmix.value.map((s) => JSON.parse(s) as MosmixArchive),
          obs.value.map((s) => JSON.parse(s) as Observation),
          now,
        ),
      };
      if (icon.status === "fulfilled" && iconEu.available) {
        iconEu.horizons = compareIcon(
          predictions.value.map((s) => JSON.parse(s) as ComparisonRecord),
          icon.value.map((s) => JSON.parse(s) as IconRun),
          mosmix.value.map((s) => JSON.parse(s) as MosmixArchive),
          obs.value.map((s) => JSON.parse(s) as Observation),
          now,
        );
      }
    } catch {
      iconEu.available = false;
      /* One bad history record must not break the existing quality API. */
    }
  }
  return {
    collection,
    mosmixComparison: comparison,
    sourceHealth: await getSourceQuality(now),
    forecastDiagnostics: diagnostics,
    iconEu,
  };
}
