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
  discoveredViaHistory?: boolean;
};

// Save reports actually present in the provider history, including a report which
// arrived late between collections. fetchedAt/recordedAt are the real times;
// neither implies that an older report was available at its issue time.
export function aviationReceipts(snapshot: Snapshot, recordedAt: string) {
  const recorded = Date.parse(recordedAt);
  const result: { kind: "metar" | "taf"; receipt: AviationReceipt }[] = [];
  if (!Number.isFinite(recorded)) return result;
  const metar = snapshot.sources.metar;
  const fetched = Date.parse(metar.fetchedAt ?? "");
  if (metar.state === "fresh" && Number.isFinite(fetched) && fetched <= recorded) {
    const reports = [snapshot.observed, ...snapshot.history].filter((r) => r !== null);
    const seen = new Set<string>();
    for (const report of reports) {
      const issued = Date.parse(report.at);
      const id = `${report.at}\n${report.raw}`;
      if (!report.raw || !Number.isFinite(issued) || issued > fetched ||
          fetched - issued > 30 * 3600000 || seen.has(id)) continue;
      seen.add(id);
      const latest = report.at === snapshot.observed?.at && report.raw === snapshot.observed?.raw;
      result.push({ kind: "metar", receipt: {
        raw: report.raw, issuedAt: report.at, fetchedAt: metar.fetchedAt!, recordedAt,
        provider: metar.detail, ...(!latest ? { discoveredViaHistory: true } : {}),
      } });
    }
  }
  const source = snapshot.sources.taf, taf = snapshot.taf;
  const issued = Date.parse(taf?.issued ?? ""), tafFetched = Date.parse(source.fetchedAt ?? "");
  if (source.state === "fresh" && taf?.raw && Number.isFinite(issued) &&
      Number.isFinite(tafFetched) && issued <= tafFetched && tafFetched <= recorded)
    result.push({ kind: "taf", receipt: {
      raw: taf.raw, issuedAt: taf.issued, fetchedAt: source.fetchedAt!, recordedAt,
      provider: source.detail, validUntil: taf.end,
    } });
  return result;
}

export async function archiveAviation(
  snapshot: Snapshot,
  recordedAt = new Date().toISOString(),
) {
  const reports = aviationReceipts(snapshot, recordedAt);
  const rows = reports.map(({ kind, receipt }) => {
    const key = kind === "metar" ? metarReceiptKey : tafArchiveKey;
    const id = createHash("sha256")
      .update(`${receipt.issuedAt}\n${receipt.raw}`)
      .digest("hex");
    return { key, receipt, lock: `krk:v2:${kind}-receipt:${id}` };
  });
  if (!rows.length) return;
  // Avoid one write per already archived report. Atomic EVAL still protects
  // against another collector inserting between this read and the write.
  let pending = rows;
  try {
    const existing = await storage<(string | null)[]>("MGET", ...rows.map((row) => row.lock));
    if (Array.isArray(existing) && existing.length === rows.length)
      pending = rows.filter((_, i) => existing[i] === null);
  } catch { /* Retry safely through the atomic writes. */ }
  for (let i = 0; i < pending.length; i += 8) {
    await Promise.all(pending.slice(i, i + 8).map(({ key, receipt, lock }) => storage(
      "EVAL",
      "if redis.call('EXISTS',KEYS[1]) == 0 then redis.call('ZADD',KEYS[2],ARGV[1],ARGV[2]); redis.call('SET',KEYS[1],'1'); return 1 end return 0",
      2, lock, key, Date.parse(recordedAt), JSON.stringify(receipt),
    )));
  }
  await Promise.all([...new Set(rows.map(({ key }) => key))].map((key) => storage("PERSIST", key)));
}
