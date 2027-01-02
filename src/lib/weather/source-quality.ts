import "server-only";
import { hasStorage, storage } from "@/lib/cache";
import {
  metarReceiptKey,
  tafArchiveKey,
  type AviationReceipt,
} from "./aviation-archive";
import { mosmixArchiveKey } from "./mosmix-archive";
import type { MosmixArchive } from "./mosmix-comparison";

type SourceHealth = {
  available: boolean;
  lastRecordedAt: string | null;
  lastFetchedAt: string | null;
  lastIssuedAt: string | null;
  last24h: number | null;
  provider?: string;
  expectedFieldsPresent?: Record<string, boolean>;
};
const missing = (): SourceHealth => ({
  available: false,
  lastRecordedAt: null,
  lastFetchedAt: null,
  lastIssuedAt: null,
  last24h: null,
});
async function source(
  key: string,
  type: "metar" | "taf" | "mosmix",
  now: number,
): Promise<SourceHealth> {
  try {
    const [rows, count] = await Promise.all([
      storage<string[]>("ZREVRANGE", key, 0, type === "metar" ? 255 : 0),
      storage<number>("ZCOUNT", key, now - 86400000, now),
    ]);
    if (!rows.length)
      return {
        available: true,
        lastRecordedAt: null,
        lastFetchedAt: null,
        lastIssuedAt: null,
        last24h: count,
      };
    if (type === "mosmix") {
      const run = JSON.parse(rows[0]) as MosmixArchive;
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
        "RRS1c",
        "ww",
      ];
      return {
        available: true,
        lastRecordedAt: run.recordedAt,
        lastFetchedAt: run.fetchedAt,
        lastIssuedAt: run.issued,
        last24h: count,
        expectedFieldsPresent: Object.fromEntries(
          fields.map((f) => [
            f,
            Array.isArray(run.values[f]) &&
              run.values[f].some((v) => v !== null),
          ]),
        ),
      };
    }
    // Several recovered reports can share one receipt timestamp. Select the
    // newest issue among that batch, not Redis's lexical tie-break order.
    const receipts = rows.map((row) => JSON.parse(row) as AviationReceipt);
    receipts.sort((a, b) => Date.parse(b.recordedAt) - Date.parse(a.recordedAt) || Date.parse(b.issuedAt) - Date.parse(a.issuedAt));
    const receipt = receipts[0];
    return {
      available: true,
      lastRecordedAt: receipt.recordedAt,
      lastFetchedAt: receipt.fetchedAt,
      lastIssuedAt: receipt.issuedAt,
      last24h: count,
      provider: receipt.provider,
    };
  } catch {
    return missing();
  }
}
export async function getSourceQuality(now = Date.now()) {
  if (!hasStorage())
    return { metar: missing(), taf: missing(), mosmix: missing() };
  const [metar, taf, mosmix] = await Promise.all([
    source(metarReceiptKey, "metar", now),
    source(tafArchiveKey, "taf", now),
    source(mosmixArchiveKey, "mosmix", now),
  ]);
  return { metar, taf, mosmix };
}
