import "server-only";
import { createHash } from "node:crypto";
import { storage } from "@/lib/cache";
import type { Snapshot } from "./model";

export const metarReceiptKey = "krk:v2:metar-receipts";
export const tafArchiveKey = "krk:v2:taf-issues";

export type AviationReceipt = {
  raw: string;
  issuedAt: string;
  fetchedAt: string;
  recordedAt: string;
  provider: string;
  validUntil?: string;
};

// Record only reports seen by the collector now, not older reports returned in
// a provider's history. Separate amendments by raw content, even at the same
// issue time; the first observed receipt wins across concurrent invocations.
export function aviationReceipts(snapshot: Snapshot, recordedAt: string) {
  const recorded = Date.parse(recordedAt);
  const result: { kind: "metar" | "taf"; receipt: AviationReceipt }[] = [];
  if (!Number.isFinite(recorded)) return result;
  for (const kind of ["metar", "taf"] as const) {
    const source = snapshot.sources[kind];
    const report = kind === "metar" ? snapshot.observed : snapshot.taf;
    const issuedAt =
      kind === "metar" ? snapshot.observed?.at : snapshot.taf?.issued;
    const issued = Date.parse(issuedAt ?? ""),
      fetched = Date.parse(source.fetchedAt ?? "");
    if (
      source.state !== "fresh" ||
      !report?.raw ||
      ![issued, fetched].every(Number.isFinite) ||
      issued > fetched ||
      fetched > recorded
    )
      continue;
    result.push({
      kind,
      receipt: {
        raw: report.raw,
        issuedAt: issuedAt!,
        fetchedAt: source.fetchedAt!,
        recordedAt,
        provider: source.detail,
        ...(kind === "taf" && snapshot.taf
          ? { validUntil: snapshot.taf.end }
          : {}),
      },
    });
  }
  return result;
}

export async function archiveAviation(
  snapshot: Snapshot,
  recordedAt = new Date().toISOString(),
) {
  const reports = aviationReceipts(snapshot, recordedAt);
  for (const { kind, receipt } of reports) {
    const key = kind === "metar" ? metarReceiptKey : tafArchiveKey;
    const id = createHash("sha256")
      .update(`${receipt.issuedAt}\n${receipt.raw}`)
      .digest("hex");
    await storage(
      "EVAL",
      "if redis.call('EXISTS',KEYS[1]) == 0 then redis.call('ZADD',KEYS[2],ARGV[1],ARGV[2]); redis.call('SET',KEYS[1],'1'); return 1 end return 0",
      2,
      `krk:v2:${kind}-receipt:${id}`,
      key,
      Date.parse(recordedAt),
      JSON.stringify(receipt),
    );
    await storage("PERSIST", key);
  }
}
