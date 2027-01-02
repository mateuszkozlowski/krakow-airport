import "server-only";
import { randomUUID } from "node:crypto";
import { storage, hasStorage } from "@/lib/cache";
import { comparisonLeads } from "./mosmix-comparison";
import { iconArchiveKey, iconAttemptsKey, type IconRun } from "./icon-comparison";
import { iconGrid, iconPoint, type IconVariable } from "./icon-grib";

const base = "https://opendata.dwd.de/weather/nwp/v1/m/icon-eu/p";
const hour = 3600000;
const variables: IconVariable[] = ["T_2M", "TD_2M", "WW"];

/** Only explicitly published run directories are candidates. */
export function iconRunsFromListing(html: string, now: number): string[] {
  const runs = [...html.matchAll(/href="(\d{4}-\d{2}-\d{2}T\d{2}(?:%3A|:)00)\//gi)].flatMap((m) => {
    const date = decodeURIComponent(m[1]);
    const ms = Date.parse(date + ":00Z");
    return Number.isFinite(ms) && ms <= now && now - ms <= 12 * hour && new Date(ms).toISOString().slice(0, 16) === date ? [new Date(ms).toISOString()] : [];
  });
  return [...new Set(runs)].sort().reverse();
}

type Fetcher = typeof fetch;
async function request(fetcher: Fetcher, url: string, signal: AbortSignal): Promise<Response> {
  const response = await fetcher(url, { cache: "no-store", signal });
  if (!response.ok) throw new Error("DWD ICON data unavailable");
  return response;
}
/** An archived sample is retrieved as one consistent native-grid model run. */
async function attempt(fetcher: Fetcher, progress: { stage: string; issued: string | null }) {
  if (!hasStorage()) throw new Error("History storage unavailable");
  const signal = AbortSignal.timeout(25000);
  progress.stage = "listing";
  const listing = await request(fetcher, `${base}/T_2M/r/`, signal);
  const html = await listing.text();
  if (html.length > 200000) throw new Error("Unexpected ICON listing");
  const started = Date.now(), issued = iconRunsFromListing(html, started)[0];
  if (!issued) throw new Error("No current ICON run");
  progress.issued = issued;
  progress.stage = "lock";
  if (await storage<number>("EXISTS", `krk:v2:icon-eu-issue:${issued}`)) return { status: "already_saved", issued };
  // Avoid two simultaneous collectors downloading the same grids. A failed
  // attempt may be retried after the short lease expires; the archive has no TTL.
  const lease = `krk:v2:icon-eu-lease:${issued}`;
  const acquired = await storage<string | null>("SET", lease, "1", "NX", "EX", 90);
  if (!acquired) return { status: "already_running", issued };
  const issueMs = Date.parse(issued);
  const nextHour = (Math.floor(started / hour) + 1) * hour;
  const times = comparisonLeads.map((lead) => nextHour + lead * hour);
  const steps = times.map((t) => (t - issueMs) / hour);
  if (steps.some((step) => !Number.isInteger(step) || step < 1 || step > 78)) throw new Error("ICON forecast range unavailable");
  const dirname = encodeURIComponent(issued.slice(0, 16));
  const jobs = times.flatMap((_, i) => variables.map((variable) => ({ variable, i, step: steps[i] })));
  const values: Record<IconVariable, number[]> = { T_2M: [], TD_2M: [], WW: [] };
  progress.stage = "fetch_and_decode";
  for (let offset = 0; offset < jobs.length; offset += 4) {
    const group = await Promise.all(jobs.slice(offset, offset + 4).map(async (job) => {
      const name = `PT${String(job.step).padStart(3, "0")}H00M.grib2`;
      const response = await request(fetcher, `${base}/${job.variable}/r/${dirname}/s/${name}`, signal);
      const length = Number(response.headers.get("content-length"));
      if (Number.isFinite(length) && length > 4_000_000) throw new Error("ICON grid too large");
      return { ...job, bytes: new Uint8Array(await response.arrayBuffer()) };
    }));
    for (const job of group) values[job.variable][job.i] = iconPoint(job.bytes, job.variable, issued, job.step);
  }
  const acquiredAt = Date.now();
  // If the cutoff crossed during fetching, these data were not available at
  // that cutoff and must not be associated with the requested horizon.
  if (acquiredAt >= nextHour) throw new Error("ICON data arrived after cutoff");
  const storedAt = new Date(acquiredAt).toISOString();
  progress.stage = "archive";
  const run: IconRun = {
    model: "icon_eu", provider: "DWD ICON-EU native grid · CC BY 4.0", issued,
    fetchedAt: storedAt, recordedAt: storedAt,
    latitude: iconGrid.latitude, longitude: iconGrid.longitude,
    time: times.map((t) => new Date(t).toISOString()),
    values: {
      temperatureC: values.T_2M.map((v) => v - 273.15),
      dewpointC: values.TD_2M.map((v) => v - 273.15),
      weatherCode: values.WW,
      // DWD native ICON-EU does not provide direct visibility or snowfall cm.
      visibilityM: times.map(() => null), snowfallCm: times.map(() => null), precipitationMm: times.map(() => null),
    },
    rawValues: { T_2M: values.T_2M, TD_2M: values.TD_2M, WW: values.WW },
    grid: { index: iconGrid.index, section3Sha256: iconGrid.section3Sha256 },
  };
  const inserted = await storage<number>("EVAL", "if redis.call('EXISTS',KEYS[1]) == 0 then redis.call('ZADD',KEYS[2],ARGV[1],ARGV[2]); redis.call('SET',KEYS[1],'1'); return 1 end return 0", 2, `krk:v2:icon-eu-issue:${issued}`, iconArchiveKey, acquiredAt, JSON.stringify(run));
  await storage("PERSIST", iconArchiveKey);
  return { status: inserted ? "saved" : "already_saved", issued };
}

/** Record each attempt without allowing diagnostic storage to block collection. */
export async function collectIconEu(fetcher: Fetcher = fetch) {
  const progress: { stage: string; issued: string | null } = { stage: "start", issued: null };
  let status = "failed", errorType: string | null = null;
  try {
    const result = await attempt(fetcher, progress);
    status = result.status;
    return result;
  } catch (error) {
    errorType = error instanceof Error ? error.name : "UnknownError";
    throw error;
  } finally {
    if (hasStorage()) {
      const recordedAt = new Date().toISOString();
      await storage("ZADD", iconAttemptsKey, Date.parse(recordedAt), JSON.stringify({ id: randomUUID(), recordedAt, status, ...progress, errorType }))
        .then(() => storage("PERSIST", iconAttemptsKey))
        .catch((error) => console.error("ICON-EU attempt audit failed", error));
    }
  }
}
