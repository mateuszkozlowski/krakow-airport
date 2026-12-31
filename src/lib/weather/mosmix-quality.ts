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

const retention = 400 * 86400000;
export async function getMosmixQuality(now = Date.now()) {
  const empty = { available: false, ...evaluateMosmix([], [], [], now) };
  const unavailable: {
    available: boolean;
    lastRecordedAt: string | null;
    last24h: number | null;
  } = { available: false, lastRecordedAt: null, last24h: null };
  if (!hasStorage())
    return { collection: unavailable, mosmixComparison: empty };
  const [last, count, obs, predictions, mosmix] = await Promise.allSettled([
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
  if (
    obs.status === "fulfilled" &&
    predictions.status === "fulfilled" &&
    mosmix.status === "fulfilled"
  ) {
    try {
      comparison = {
        available: true,
        ...evaluateMosmix(
          predictions.value.map((s) => JSON.parse(s) as ComparisonRecord),
          mosmix.value.map((s) => JSON.parse(s) as MosmixArchive),
          obs.value.map((s) => JSON.parse(s) as Observation),
          now,
        ),
      };
    } catch {
      /* One bad history record must not break the existing quality API. */
    }
  }
  return { collection, mosmixComparison: comparison };
}
