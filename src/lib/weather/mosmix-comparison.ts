import type { Observation, Period, Snapshot } from "./model";
import { verificationIndex } from "./verification";
import { snowStatus } from "./snow-status";

const hour = 3600000;
export const comparisonLeads = [3, 6, 12, 24] as const;
export type Lead = (typeof comparisonLeads)[number];
export type MosmixArchive = {
  issued: string;
  fetchedAt: string;
  recordedAt: string;
  time: string[];
  values: Record<string, (number | null)[]>;
};
export type ComparisonRecord = {
  recordedAt: string;
  observedAt: string | null;
  observedVisibility: number | null;
  tafIssueAt: string | null;
  tafFetchedAt: string | null;
  forecasts: {
    lead: Lead;
    target: string;
    taf: number | null;
    tafPrevailing?: boolean | null;
    tafAny?: boolean | null;
    tafSnowPrevailing?: boolean | null;
    tafSnowAny?: boolean | null;
  }[];
};

// A prevailing condition or a TEMPO group is not a numeric probability.
// A single explicit PROB group for the event can be scored as stated; other
// combinations would need assumptions about timing or joint probabilities.
export function explicitTafProbability(period: Period, threshold = 1000): number | null {
  if (
    period.conditions.visibility === null ||
    period.conditions.visibility < threshold
  )
    return null;
  const changes = period.scenarios.filter(
    (s) => s.conditions.visibility === null || s.conditions.visibility < threshold,
  );
  if (changes.length !== 1) return null;
  const change = changes[0];
  if (
    change.conditions.visibility === null ||
    change.probability === null ||
    !Number.isFinite(change.probability) ||
    change.probability < 0 ||
    change.probability > 100
  )
    return null;
  return change.probability / 100;
}

export function comparisonRecord(
  snapshot: Snapshot,
  recordedAt: string,
): ComparisonRecord {
  const recorded = Date.parse(recordedAt);
  const metarFetched = Date.parse(snapshot.sources.metar.fetchedAt ?? "");
  const obs = snapshot.observed;
  const observed = Date.parse(obs?.at ?? "");
  const metarValid =
    snapshot.sources.metar.state === "fresh" &&
    Number.isFinite(metarFetched) &&
    metarFetched <= recorded &&
    Number.isFinite(observed) &&
    observed <= metarFetched &&
    recorded - observed <= 90 * 60000 &&
    obs?.conditions.visibility != null &&
    Number.isFinite(obs.conditions.visibility) &&
    obs.conditions.visibility >= 0;
  const tafIssued = Date.parse(snapshot.taf?.issued ?? "");
  const tafFetched = Date.parse(snapshot.sources.taf.fetchedAt ?? "");
  const tafValid =
    snapshot.sources.taf.state === "fresh" &&
    Number.isFinite(tafIssued) &&
    Number.isFinite(tafFetched) &&
    tafIssued <= tafFetched &&
    tafFetched <= recorded;
  const nextHour = (Math.floor(recorded / hour) + 1) * hour;
  return {
    recordedAt,
    observedAt: metarValid ? obs!.at : null,
    observedVisibility: metarValid ? obs!.conditions.visibility : null,
    tafIssueAt: tafValid ? snapshot.taf!.issued : null,
    tafFetchedAt: tafValid ? snapshot.sources.taf.fetchedAt : null,
    forecasts: comparisonLeads.map((lead) => {
      const target = new Date(nextHour + lead * hour).toISOString();
      const period =
        tafValid && Date.parse(snapshot.taf!.end) > Date.parse(target)
          ? snapshot.forecast.find(
              (p) => p.source === "TAF" && p.start <= target && p.end > target,
            )
          : undefined;
      return {
        lead,
        target,
        taf: period ? explicitTafProbability(period) : null,
        tafPrevailing:
          period?.conditions.visibility == null
            ? null
            : period.conditions.visibility < 1000,
        tafAny:
          !period ||
          period.conditions.visibility === null ||
          period.scenarios.some((s) => s.conditions.visibility === null)
            ? null
            : period.conditions.visibility < 1000 ||
              period.scenarios.some((s) => s.conditions.visibility! < 1000),
        tafSnowPrevailing: period ? snowStatus(period.conditions.weather) : null,
        tafSnowAny: period ? (() => {
          const parts = [snowStatus(period.conditions.weather), ...period.scenarios.map((s) => snowStatus(s.conditions.weather))];
          return parts.includes(true) ? true : parts.includes(null) ? null : false;
        })() : null,
      };
    }),
  };
}

type Score = {
  samples: number;
  brier: number | null;
  hits: number;
  misses: number;
  falseAlarms: number;
  correctNegatives: number;
};
const score = (): Score => ({
  samples: 0,
  brier: null,
  hits: 0,
  misses: 0,
  falseAlarms: 0,
  correctNegatives: 0,
});
function add(s: Score, p: number, outcome: 0 | 1) {
  s.brier = ((s.brier ?? 0) * s.samples + (p - outcome) ** 2) / ++s.samples;
  if (p >= 0.5) {
    if (outcome) s.hits++;
    else s.falseAlarms++;
  } else if (outcome) s.misses++;
  else s.correctNegatives++;
}

/** Scores all three sources on identical valid hours and the <1000 m event. */
export function evaluateMosmix(
  records: ComparisonRecord[],
  runs: MosmixArchive[],
  observations: Observation[],
  now = Date.now(),
) {
  const verify = verificationIndex(observations, now);
  const validTimes = observations
    .map((o) => Date.parse(o.at))
    .filter((t) => Number.isFinite(t) && t <= now);
  let observedHours = 0,
    observedFogEpisodes = 0,
    previousFogHour: number | null = null;
  if (validTimes.length) {
    const start =
      Math.ceil(validTimes.reduce((a, b) => Math.min(a, b), Infinity) / hour) *
      hour;
    for (let target = start; target <= now - 20 * 60000; target += hour) {
      const observed = verify(target);
      if (!observed) {
        previousFogHour = null;
        continue;
      }
      observedHours++;
      if (observed.conditions.visibility! < 1000) {
        if (previousFogHour === null || target - previousFogHour > hour)
          observedFogEpisodes++;
        previousFogHour = target;
      } else previousFogHour = null;
    }
  }
  const sortedRuns = runs
    .flatMap((run) => {
      const recorded = Date.parse(run.recordedAt),
        fetched = Date.parse(run.fetchedAt),
        issued = Date.parse(run.issued);
      if (
        ![recorded, fetched, issued].every(Number.isFinite) ||
        issued > fetched ||
        fetched > recorded
      )
        return [];
      return [
        {
          recorded,
          values: new Map(
            run.time.map((t, i) => [
              Date.parse(t),
              run.values.VV10?.[i] ?? null,
            ]),
          ),
        },
      ];
    })
    .sort((a, b) => a.recorded - b.recorded);
  const output = comparisonLeads.map((lead) => {
    const result = {
      leadHours: lead,
      pairedHours: 0,
      missingNumericTaf: 0,
      fogEpisodes: 0,
      since: null as string | null,
      last: null as string | null,
      mosmix: score(),
      taf: score(),
      persistence: score(),
    };
    const targets = new Map<number, ComparisonRecord>();
    // The latest recorded eligible snapshot wins; no hindsight or backfilling.
    for (const row of [...records].sort(
      (a, b) => Date.parse(b.recordedAt) - Date.parse(a.recordedAt),
    )) {
      const forecast = row.forecasts?.find((f) => f.lead === lead);
      if (!forecast) continue;
      const target = Date.parse(forecast.target),
        recorded = Date.parse(row.recordedAt);
      if (
        ![target, recorded].every(Number.isFinite) ||
        recorded >= target - lead * hour ||
        target > now - 20 * 60000 ||
        targets.has(target)
      )
        continue;
      targets.set(target, row);
    }
    let lastScored: number | null = null;
    let previousFog = false;
    for (const [target, row] of [...targets].sort((a, b) => a[0] - b[0])) {
      const cutoff = target - lead * hour;
      const observedAt = Date.parse(row.observedAt ?? "");
      if (
        !Number.isFinite(observedAt) ||
        observedAt > Date.parse(row.recordedAt) ||
        Date.parse(row.recordedAt) - observedAt > 90 * 60000 ||
        row.observedVisibility === null ||
        !Number.isFinite(row.observedVisibility) ||
        row.observedVisibility < 0
      )
        continue;
      const outcomeObservation = verify(target);
      if (!outcomeObservation) continue;
      let mosmix: number | null = null;
      let lo = 0,
        hi = sortedRuns.length;
      while (lo < hi) {
        const middle = (lo + hi) >>> 1;
        if (sortedRuns[middle].recorded < cutoff) lo = middle + 1;
        else hi = middle;
      }
      for (let i = lo - 1; i >= 0; i--) {
        const run = sortedRuns[i];
        if (target - run.recorded > 48 * hour) break;
        if (!run.values.has(target)) continue;
        const value = run.values.get(target);
        if (
          value != null &&
          Number.isFinite(value) &&
          value >= 0 &&
          value <= 100
        )
          mosmix = value / 100;
        break;
      }
      if (mosmix === null) continue;
      const forecast = row.forecasts.find(
        (f) => f.lead === lead && Date.parse(f.target) === target,
      )!;
      const issue = Date.parse(row.tafIssueAt ?? ""),
        fetched = Date.parse(row.tafFetchedAt ?? "");
      if (
        forecast.taf === null ||
        !Number.isFinite(forecast.taf) ||
        forecast.taf < 0 ||
        forecast.taf > 1 ||
        !Number.isFinite(issue) ||
        !Number.isFinite(fetched) ||
        issue > fetched ||
        fetched > Date.parse(row.recordedAt)
      ) {
        result.missingNumericTaf++;
        continue;
      }
      const outcome = outcomeObservation.conditions.visibility! < 1000 ? 1 : 0;
      const persistence = row.observedVisibility < 1000 ? 1 : 0;
      add(result.mosmix, mosmix, outcome);
      add(result.taf, forecast.taf, outcome);
      add(result.persistence, persistence, outcome);
      result.pairedHours++;
      if (
        outcome &&
        (!previousFog || lastScored === null || target - lastScored > hour)
      )
        result.fogEpisodes++;
      lastScored = target;
      previousFog = outcome === 1;
      result.since ??= new Date(target).toISOString();
      result.last = new Date(target).toISOString();
    }
    return result;
  });
  return {
    thresholdMetres: 1000,
    alarmThreshold: 0.5,
    observedHours,
    observedFogEpisodes,
    pairing: "same hours with numeric TAF, MOSMIX and persistence",
    episodeDefinition:
      "consecutive paired hours below 1000 m; gaps split episodes",
    horizons: output,
  };
}
