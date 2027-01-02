import "server-only";
import { hasStorage, storage } from "@/lib/cache";
import type { Snapshot } from "./model";
import type { FogInputs } from "./fog-v2-inputs";
import { winterEvidence, type WinterEvidence } from "./winter-research";

export const winterArchiveKey = "krk:v2:winter-precip-research";

/** A retry cannot overwrite or duplicate the same evidence; archives never expire. */
export async function collectWinterEvidence(snapshot: Snapshot, inputs: Pick<FogInputs, "recordedAt" | "local" | "failed">) {
  if (!hasStorage()) throw new Error("History storage unavailable");
  const evidence = winterEvidence(snapshot, inputs);
  const inserted = await storage<number>("EVAL",
    "if redis.call('EXISTS',KEYS[1]) == 0 then redis.call('ZADD',KEYS[2],ARGV[1],ARGV[2]); redis.call('SET',KEYS[1],'1'); return 1 end return 0",
    2, `krk:v2:winter-evidence:${evidence.id}`, winterArchiveKey, Date.parse(evidence.recordedAt), JSON.stringify(evidence));
  await storage("PERSIST", winterArchiveKey);
  return { id: evidence.id, stored: inserted === 1 };
}

/** Health only; full research records remain in the authenticated export. */
export async function getWinterHealth(now = Date.now()) {
  const unavailable = { available: false, lastRecordedAt: null, recordsLast24h: null, latest: null };
  if (!hasStorage()) return unavailable;
  try {
    const [rows, count] = await Promise.all([
      storage<string[]>("ZREVRANGE", winterArchiveKey, 0, 0),
      storage<number>("ZCOUNT", winterArchiveKey, now - 86400000, now),
    ]);
    const row = rows.length ? JSON.parse(rows[0]) as WinterEvidence : null;
    return { available: true, lastRecordedAt: row?.recordedAt ?? null, recordsLast24h: count,
      latest: row ? { metarAt: row.observed[0]?.latestReportAt ?? null,
        imgwRainAt: row.imgw.rain10m?.at ?? null, imgwFailed: row.sources.imgwFailed,
        forecastWindows: row.forecastWindows.length } : null };
  } catch { return unavailable; }
}
