import { verificationIndex } from "./verification";
import {
  comparisonLeads,
  type ComparisonRecord,
  type MosmixArchive,
} from "./mosmix-comparison";
import type { Observation } from "./model";
const hour = 3600000;

type Pair = {
  target: number;
  cutoff: number;
  outcome: boolean;
  initial: boolean;
  probability: number;
  prevailing: boolean | null;
  any: boolean | null;
};
type Counts = {
  samples: number;
  hits: number;
  misses: number;
  falseAlarms: number;
  correctNegatives: number;
};
const counts = (): Counts => ({
  samples: 0,
  hits: 0,
  misses: 0,
  falseAlarms: 0,
  correctNegatives: 0,
});
function add(c: Counts, predicted: boolean, actual: boolean) {
  c.samples++;
  if (actual) {
    if (predicted) c.hits++;
    else c.misses++;
  } else {
    if (predicted) c.falseAlarms++;
    else c.correctNegatives++;
  }
}
function candidateHours(
  records: ComparisonRecord[],
  lead: number,
  now: number,
) {
  const result = new Map<number, ComparisonRecord>();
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
      result.has(target)
    )
      continue;
    result.set(target, row);
  }
  return result;
}

/** Descriptive uncertainty only: whole UTC weeks are resampled, not hours. */
export function pairedWeekInterval(rows: { at: number; difference: number }[]) {
  const blocks = new Map<number, { sum: number; count: number }>();
  for (const row of rows) {
    if (!Number.isFinite(row.at) || !Number.isFinite(row.difference)) continue;
    // 1970-01-05 was a Monday; fixed UTC weeks avoid local DST changes.
    const week = Math.floor((row.at - 4 * 86400000) / (7 * 86400000));
    const block = blocks.get(week) ?? { sum: 0, count: 0 };
    block.sum += row.difference;
    block.count++;
    blocks.set(week, block);
  }
  if (blocks.size < 5) return null;
  const entries = [...blocks.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([, v]) => v);
  let seed = 0x4b524b;
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 0x100000000;
  };
  const differences: number[] = [];
  for (let i = 0; i < 1000; i++) {
    let sum = 0,
      count = 0;
    for (let n = 0; n < entries.length; n++) {
      const b = entries[Math.floor(random() * entries.length)];
      sum += b.sum;
      count += b.count;
    }
    differences.push(sum / count);
  }
  differences.sort((a, b) => a - b);
  return {
    blocks: entries.length,
    replicates: 1000,
    low: differences[24],
    high: differences[974],
    unit: "Brier MOSMIX minus persistence",
  };
}

/** Diagnostic-only scores: probabilities and deterministic TAF rules stay separate. */
export function forecastDiagnostics(
  records: ComparisonRecord[],
  runs: MosmixArchive[],
  observations: Observation[],
  now = Date.now(),
) {
  const verify = verificationIndex(observations, now);
  const indexed = runs
    .flatMap((run) => {
      const issued = Date.parse(run.issued),
        fetched = Date.parse(run.fetchedAt),
        recorded = Date.parse(run.recordedAt);
      if (
        ![issued, fetched, recorded].every(Number.isFinite) ||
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
  const horizons = comparisonLeads.map((lead) => {
    const pairs: Pair[] = [];
    for (const [target, row] of candidateHours(records, lead, now)) {
      const observedAt = Date.parse(row.observedAt ?? ""),
        recorded = Date.parse(row.recordedAt),
        cutoff = target - lead * hour;
      if (
        !Number.isFinite(observedAt) ||
        observedAt > recorded ||
        recorded - observedAt > 90 * 60000 ||
        row.observedVisibility === null ||
        !Number.isFinite(row.observedVisibility) ||
        row.observedVisibility < 0
      )
        continue;
      const observation = verify(target);
      if (!observation) continue;
      let lo = 0,
        hi = indexed.length;
      while (lo < hi) {
        const mid = (lo + hi) >>> 1;
        if (indexed[mid].recorded < cutoff) lo = mid + 1;
        else hi = mid;
      }
      let probability: number | null = null;
      for (let i = lo - 1; i >= 0; i--) {
        const run = indexed[i];
        if (target - run.recorded > 48 * hour) break;
        if (!run.values.has(target)) continue;
        const v = run.values.get(target);
        if (v != null && Number.isFinite(v) && v >= 0 && v <= 100)
          probability = v / 100;
        break;
      }
      if (probability === null) continue;
      const f = row.forecasts.find(
        (f) => f.lead === lead && Date.parse(f.target) === target,
      )!;
      const fetched = Date.parse(row.tafFetchedAt ?? ""),
        issued = Date.parse(row.tafIssueAt ?? "");
      const validTaf =
        [fetched, issued].every(Number.isFinite) &&
        issued <= fetched &&
        fetched <= recorded;
      pairs.push({
        target,
        cutoff,
        outcome: observation.conditions.visibility! < 1000,
        initial: row.observedVisibility < 1000,
        probability,
        prevailing:
          validTaf && typeof f.tafPrevailing === "boolean"
            ? f.tafPrevailing
            : null,
        any: validTaf && typeof f.tafAny === "boolean" ? f.tafAny : null,
      });
    }
    pairs.sort((a, b) => a.target - b.target);
    const calibration = Array.from({ length: 5 }, (_, i) => ({
      from: i * 0.2,
      to: (i + 1) * 0.2,
      samples: 0,
      meanProbability: null as number | null,
      observedFrequency: null as number | null,
    }));
    const all = {
      samples: 0,
      brier: null as number | null,
      mosmix: counts(),
      persistence: counts(),
      persistenceBrier: null as number | null,
      persistenceCalibration: [false, true].map((condition) => ({
        initialBelow1000: condition,
        samples: 0,
        observedFrequency: null as number | null,
      })),
    };
    const transition = {
      onset: { mosmix: counts(), persistence: counts() },
      recovery: { mosmix: counts(), persistence: counts() },
    };
    const categorical = {
      prevailing: { taf: counts(), mosmix: counts(), persistence: counts() },
      anyCondition: { taf: counts(), mosmix: counts(), persistence: counts() },
    };
    for (const p of pairs) {
      const y = p.outcome ? 1 : 0;
      all.brier =
        ((all.brier ?? 0) * all.samples + (p.probability - y) ** 2) /
        ++all.samples;
      add(all.mosmix, p.probability >= 0.5, p.outcome);
      add(all.persistence, p.initial, p.outcome);
      all.persistenceBrier =
        ((all.persistenceBrier ?? 0) * (all.samples - 1) +
          ((p.initial ? 1 : 0) - y) ** 2) /
        all.samples;
      const persistenceBin = all.persistenceCalibration[p.initial ? 1 : 0];
      persistenceBin.observedFrequency =
        ((persistenceBin.observedFrequency ?? 0) * persistenceBin.samples + y) /
        ++persistenceBin.samples;
      const bin = calibration[Math.min(4, Math.floor(p.probability * 5))];
      bin.meanProbability =
        ((bin.meanProbability ?? 0) * bin.samples + p.probability) /
        (bin.samples + 1);
      bin.observedFrequency =
        ((bin.observedFrequency ?? 0) * bin.samples + y) / ++bin.samples;
      if (!p.initial) {
        add(transition.onset.mosmix, p.probability >= 0.5, p.outcome);
        add(transition.onset.persistence, p.initial, p.outcome);
      } else {
        add(transition.recovery.mosmix, p.probability < 0.5, !p.outcome);
        add(transition.recovery.persistence, !p.initial, !p.outcome);
      }
      for (const [name, value] of [
        ["prevailing", p.prevailing],
        ["anyCondition", p.any],
      ] as const)
        if (value !== null) {
          add(categorical[name].taf, value, p.outcome);
          add(categorical[name].mosmix, p.probability >= 0.5, p.outcome);
          add(categorical[name].persistence, p.initial, p.outcome);
        }
    }
    // Strict episode transitions: missing observations censor a boundary, and
    // forecasts used for warning must precede the event by the required lead.
    let onsetEvents = 0,
      onsetDetected = 0,
      recoveryEvents = 0,
      recoveryDetected = 0;
    for (const p of pairs) {
      const previous = verify(p.target - hour);
      if (!previous) continue;
      const was = previous.conditions.visibility! < 1000;
      if (!was && p.outcome && !p.initial) {
        onsetEvents++;
        if (p.probability >= 0.5) onsetDetected++;
      }
      if (was && !p.outcome && p.initial) {
        recoveryEvents++;
        if (p.probability < 0.5) recoveryDetected++;
      }
    }
    return {
      leadHours: lead,
      all,
      calibration,
      pairedBrierDifference95: pairedWeekInterval(
        pairs.map((p) => ({
          at: p.target,
          difference:
            (p.probability - (p.outcome ? 1 : 0)) ** 2 -
            ((p.initial ? 1 : 0) - (p.outcome ? 1 : 0)) ** 2,
        })),
      ),
      transition,
      categorical,
      events: {
        onset: { eligible: onsetEvents, detected: onsetDetected },
        recovery: { eligible: recoveryEvents, detected: recoveryDetected },
      },
    };
  });
  return {
    thresholdMetres: 1000,
    alarmThreshold: 0.5,
    note: "Research-only; calibration and transition samples are not independent; TAF categories are not probabilities. Unknown or missing observations are excluded.",
    horizons,
  };
}
