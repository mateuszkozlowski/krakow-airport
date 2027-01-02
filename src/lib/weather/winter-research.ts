import { createHash } from "node:crypto";
import type { Conditions, Observation, Snapshot } from "./model";
import type { FogInputs, LocalReport } from "./fog-v2-inputs";
import { snowStatus } from "./snow-status";

// Descriptive research evidence only. No risk score or operational claim is produced.
const hour = 3600000;
const maxGap = 90 * 60000;
type Phenomenon = "snow" | "freezing_precipitation";
type State = boolean | null;
type CheckedReport = Observation & { conflicting?: boolean };
type Window = {
  phenomenon: Phenomenon;
  source: "TAF" | "model";
  variant: string;
  probability: number | null;
  start: string;
  end: string;
  windowMinutes: number;
  windowBeganBySnapshot: boolean;
  intermittentOrTransition: boolean;
  codes: string[];
  slices: {
    start: string; end: string; codes: string[]; visibilityM: number | null;
    temperatureC: number | null; temperatureSource: "model" | null; windKt: number | null; gustKt: number | null;
    snowfallCm: number | null; solidPrecipitation: Conditions["solidPrecipitation"];
  }[];
};
type ObservedEpisode = {
  phenomenon: Phenomenon;
  firstReportAt: string;
  lastReportAt: string;
  onsetAfter: string | null;
  endedBy: string | null;
  elapsedBetweenPositiveReportsMinutes: number;
  reportCount: number;
  censored: boolean;
  continuityNotProven: true;
};
const phenomena: Phenomenon[] = ["snow", "freezing_precipitation"];
const localCodes = (codes: string[]) => codes.filter((c) => !/^(?:VC|RE)/.test(c));
function state(codes: string[], phenomenon: Phenomenon): State {
  if (phenomenon === "snow") return snowStatus(codes);
  const local = localCodes(codes);
  if (local.some((c) => /FZ(?:RA|DZ)/.test(c))) return true;
  return local.some((c) => /UP/.test(c)) ? null : false;
}
function relevant(codes: string[], phenomenon: Phenomenon) {
  return localCodes(codes).filter((c) => phenomenon === "snow"
    ? /SN|SG/.test(c) && !/(?:BL|DR)SN/.test(c)
    : /FZ(?:RA|DZ)/.test(c)).sort();
}
function validSource(snapshot: Snapshot, source: "metar" | "taf" | "model", recorded: number) {
  const status = snapshot.sources[source], fetched = Date.parse(status.fetchedAt ?? "");
  if (status.state !== "fresh" || !Number.isFinite(fetched) || fetched > recorded) return false;
  if (source !== "taf") return true;
  const issue = Date.parse(snapshot.taf?.issued ?? ""), end = Date.parse(snapshot.taf?.end ?? "");
  return Number.isFinite(issue) && issue <= fetched && Number.isFinite(end) && end > recorded;
}
function reports(snapshot: Snapshot, recorded: number): CheckedReport[] {
  if (!validSource(snapshot, "metar", recorded)) return [];
  const fetched = Date.parse(snapshot.sources.metar.fetchedAt!);
  const unique = new Map<string, CheckedReport>();
  for (const o of [...snapshot.history, ...(snapshot.observed ? [snapshot.observed] : [])]) {
    const at = Date.parse(o.at);
    if (!Number.isFinite(at) || at > fetched || at > recorded || at < recorded - 24 * hour || !o.raw) continue;
    const previous = unique.get(o.at);
    if (!previous) unique.set(o.at, { ...o });
    else if (previous.raw !== o.raw) unique.set(o.at, { ...previous, conflicting: true });
  }
  return [...unique.values()].sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
}
function observedEpisodes(list: CheckedReport[], phenomenon: Phenomenon): ObservedEpisode[] {
  const out: ObservedEpisode[] = [];
  let episode: ObservedEpisode | null = null, previous: CheckedReport | null = null;
  for (const report of list) {
    const time = Date.parse(report.at), old = previous ? Date.parse(previous.at) : NaN;
    const s = report.conflicting ? null : state(report.conditions.weather, phenomenon);
    const contiguous = previous !== null && time - old <= maxGap;
    if (episode && (!contiguous || s === null)) {
      episode.censored = true;
      episode = null;
    }
    if (s === true) {
      if (!episode) {
        episode = { phenomenon, firstReportAt: report.at, lastReportAt: report.at,
          onsetAfter: contiguous && previous && !previous.conflicting && state(previous.conditions.weather, phenomenon) === false ? previous.at : null,
          endedBy: null, elapsedBetweenPositiveReportsMinutes: 0, reportCount: 0, censored: true, continuityNotProven: true };
        out.push(episode);
      }
      episode.lastReportAt = report.at;
      episode.elapsedBetweenPositiveReportsMinutes = (time - Date.parse(episode.firstReportAt)) / 60000;
      episode.reportCount++;
    } else if (s === false && episode) {
      episode.endedBy = report.at;
      episode.censored = episode.onsetAfter === null;
      episode = null;
    }
    previous = report;
  }
  return out;
}
function forecastCoverage(snapshot: Snapshot, recorded: number) {
  const intervals = snapshot.forecast.flatMap((p) => {
    const start = Date.parse(p.start), end = Date.parse(p.end);
    if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start || end <= recorded || start >= recorded + 48 * hour || !validSource(snapshot, p.source === "TAF" ? "taf" : "model", recorded)) return [];
    return [{ source: p.source, start: new Date(Math.max(start, recorded)).toISOString(), end: new Date(Math.min(end, recorded + 48 * hour)).toISOString() }];
  }).sort((a, b) => a.start.localeCompare(b.start));
  const result: typeof intervals = [];
  for (const interval of intervals) {
    const last = result.at(-1);
    if (last && last.source === interval.source && last.end === interval.start) last.end = interval.end;
    else result.push({ ...interval });
  }
  return result;
}
function forecastWindows(snapshot: Snapshot, recorded: number): Window[] {
  const segments: Window[] = [];
  for (const p of snapshot.forecast) {
    const start = Date.parse(p.start), end = Date.parse(p.end);
    if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start || end <= recorded || start >= recorded + 48 * hour || !validSource(snapshot, p.source === "TAF" ? "taf" : "model", recorded)) continue;
    const variants: { conditions: Conditions; variant: string; probability: number | null }[] = [
      { conditions: p.conditions, variant: "prevailing", probability: null },
      ...p.scenarios.map((s) => ({ conditions: s.conditions, variant: s.kind, probability: s.probability })),
    ];
    for (const v of variants) for (const phenomenon of phenomena) {
      if (state(v.conditions.weather, phenomenon) !== true) continue;
      const a = Math.max(start, recorded), b = Math.min(end, recorded + 48 * hour);
      const probability = v.probability !== null && Number.isFinite(v.probability) && v.probability >= 0 && v.probability <= 100 ? v.probability : null;
      const from = new Date(a).toISOString(), to = new Date(b).toISOString();
      const codes = relevant(v.conditions.weather, phenomenon), c = v.conditions;
      segments.push({ phenomenon, source: p.source, variant: v.variant, probability,
        start: from, end: to, windowMinutes: (b - a) / 60000,
        windowBeganBySnapshot: start <= recorded, intermittentOrTransition: v.variant !== "prevailing", codes,
        slices: [{ start: from, end: to, codes, visibilityM: c.visibility, temperatureC: c.temperature,
          temperatureSource: c.temperature === null ? null : "model", windKt: c.wind?.speed ?? null, gustKt: c.wind?.gust ?? null, snowfallCm: c.snowfallCm ?? null,
          solidPrecipitation: c.solidPrecipitation ?? null }] });
    }
  }
  // Union matching overlapping or adjoining representations. Scenario windows
  // never assert that a TEMPO/PROB condition lasts for the whole interval.
  const key = (w: Window) => JSON.stringify([w.phenomenon, w.source, w.variant, w.probability]);
  segments.sort((a, b) => key(a).localeCompare(key(b)) || a.start.localeCompare(b.start) || a.end.localeCompare(b.end));
  const result: Window[] = [];
  for (const w of segments) {
    const previous = result.at(-1);
    if (previous && key(previous) === key(w) && previous.end >= w.start) {
      if (w.end > previous.end) previous.end = w.end;
      previous.windowMinutes = (Date.parse(previous.end) - Date.parse(previous.start)) / 60000;
      previous.codes = [...new Set([...previous.codes, ...w.codes])].sort();
      previous.slices.push(...w.slices);
    } else result.push({ ...w });
  }
  return result.sort((a, b) => a.start.localeCompare(b.start) || key(a).localeCompare(key(b)));
}
function localReading(local: LocalReport[], recorded: number) {
  const station = local.find((r) => r.station === "350190566");
  const valid = (r: LocalReport["rain10m"]) => r && Number.isFinite(Date.parse(r.at)) && Date.parse(r.at) <= recorded && recorded - Date.parse(r.at) <= 3 * hour ? r : null;
  return { station: "350190566", provider: "IMGW-PIB meteo", rain10m: valid(station?.rain10m ?? null),
    temperature: valid(station?.temperature ?? null), accumulated: null,
    note: "Ten-minute point sample only; neither precipitation phase nor a continuous multi-hour total is established." };
}

export function winterEvidence(snapshot: Snapshot, inputs: Pick<FogInputs, "recordedAt" | "local" | "failed">) {
  const recorded = Date.parse(inputs.recordedAt);
  if (!Number.isFinite(recorded) || !Number.isFinite(Date.parse(snapshot.generatedAt)) || Date.parse(snapshot.generatedAt) > recorded) throw new Error("Invalid winter research chronology");
  const list = reports(snapshot, recorded), last = list.at(-1);
  const isCurrent = !!last && recorded - Date.parse(last.at) <= maxGap;
  const windows = forecastWindows(snapshot, recorded);
  const observed = phenomena.map((phenomenon) => ({ phenomenon,
    current: isCurrent && !last!.conflicting ? state(last!.conditions.weather, phenomenon) : null,
    latestReportAt: last?.at ?? null, episodes: observedEpisodes(list, phenomenon) }));
  // Preserve the actual time a snapshot was received. Later reports never leak
  // into it, even when they describe an earlier meteorological period.
  const fingerprint = createHash("sha256").update(JSON.stringify({ slot: Math.floor(recorded / (30 * 60000)),
    observed: snapshot.observed?.raw ?? null, taf: snapshot.taf?.raw ?? null,
    history: snapshot.history.map((o) => [o.at, o.raw]), modelFetched: snapshot.sources.model.fetchedAt,
    local: inputs.local })).digest("hex");
  return { schemaVersion: 1, id: fingerprint, recordedAt: inputs.recordedAt, generatedAt: snapshot.generatedAt,
    sources: { metar: snapshot.sources.metar, taf: snapshot.sources.taf, model: snapshot.sources.model,
      tafIssuedAt: snapshot.taf?.issued ?? null, imgwFailed: inputs.failed.includes("local") },
    observed, forecastCoverage: forecastCoverage(snapshot, recorded), forecastWindows: windows, imgw: localReading(inputs.local, recorded) };
}
export type WinterEvidence = ReturnType<typeof winterEvidence>;
