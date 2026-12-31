import "server-only";
import { cached, hasStorage, storage } from "@/lib/cache";
import { fetchMosmix, type MosmixData } from "./mosmix";
import type { MosmixArchive } from "./mosmix-comparison";

export const mosmixArchiveKey = "krk:v2:mosmix-runs";
const fields = [
  "VV",
  "VV10",
  "wwM",
  "N05",
  "Nl",
  "TTT",
  "Td",
  "FF",
  "DD",
] as const;
const ttl = 401 * 86400;
const retention = 400 * 86400000;

export function archiveMosmix(
  data: MosmixData,
  fetchedAt: number,
  recordedAt: number,
): MosmixArchive {
  const issued = Date.parse(data.issued);
  if (
    ![issued, fetchedAt, recordedAt].every(Number.isFinite) ||
    issued > fetchedAt ||
    fetchedAt > recordedAt
  )
    throw new Error("Invalid MOSMIX chronology");
  const indices = data.time
    .map((t, i) => ({ t: Date.parse(t), i }))
    .filter(
      ({ t }) =>
        Number.isFinite(t) && t >= recordedAt && t < recordedAt + 48 * 3600000,
    )
    .map(({ i }) => i);
  if (indices.length !== 48) throw new Error("Incomplete 48-hour MOSMIX run");
  return {
    issued: data.issued,
    fetchedAt: new Date(fetchedAt).toISOString(),
    recordedAt: new Date(recordedAt).toISOString(),
    time: indices.map((i) => data.time[i]),
    values: Object.fromEntries(
      fields.map((field) => [
        field,
        indices.map((i) => data.values[field]?.[i] ?? null),
      ]),
    ),
  };
}

/** Save only the first copy of each actual issue; never alter or backfill it. */
export async function collectMosmix() {
  if (!hasStorage()) throw new Error("History storage unavailable");
  const { data, fetchedAt } = await cached(
    "mosmix-archive",
    fetchMosmix,
    12 * 3600,
    1800,
  );
  const recorded = Date.now();
  const run = archiveMosmix(data, fetchedAt, recorded);
  await saveMosmixRun(run);
}

export async function saveMosmixRun(run: MosmixArchive) {
  const recorded = Date.parse(run.recordedAt);
  if (!Number.isFinite(recorded))
    throw new Error("Invalid MOSMIX receipt time");
  await storage(
    "EVAL",
    "if redis.call('EXISTS',KEYS[1]) == 0 then redis.call('ZADD',KEYS[2],ARGV[1],ARGV[2]); redis.call('SET',KEYS[1],'1','EX',ARGV[3]); return 1 end return 0",
    2,
    `krk:v2:mosmix-issue:${run.issued}`,
    mosmixArchiveKey,
    recorded,
    JSON.stringify(run),
    ttl,
  );
  await Promise.all([
    storage("ZREMRANGEBYSCORE", mosmixArchiveKey, "-inf", recorded - retention),
    storage("EXPIRE", mosmixArchiveKey, ttl),
  ]);
}
