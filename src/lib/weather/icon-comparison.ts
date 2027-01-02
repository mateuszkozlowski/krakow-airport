import type { Observation } from "./model";
import { comparisonLeads, type ComparisonRecord, type MosmixArchive } from "./mosmix-comparison";
import { verificationIndex } from "./verification";
import { snowStatus, wmoSnow } from "./snow-status";

const hour = 3600000;
export const iconArchiveKey = "krk:v2:icon-eu-runs";
export const iconAttemptsKey = "krk:v2:icon-eu-attempts";
/** Data actually received at recordedAt, never a reconstructed past forecast. */
export type IconRun = {
  model: "icon_eu";
  provider: string;
  issued: string | null;
  fetchedAt: string;
  recordedAt: string;
  latitude: number;
  longitude: number;
  time: string[];
  rawValues?: Record<string, number[]>;
  grid?: { index: number; section3Sha256: string };
  values: {
    temperatureC: (number | null)[];
    dewpointC: (number | null)[];
    visibilityM: (number | null)[];
    weatherCode: (number | null)[];
    snowfallCm: (number | null)[];
    precipitationMm: (number | null)[];
  };
};

const number = (x: unknown): x is number => typeof x === "number" && Number.isFinite(x);
const fresh = (run: { issued: string | null; fetchedAt: string; recordedAt: string }) => {
  const issued = run.issued === null ? null : Date.parse(run.issued);
  const fetched = Date.parse(run.fetchedAt), recorded = Date.parse(run.recordedAt);
  return Number.isFinite(fetched) && Number.isFinite(recorded) && fetched <= recorded &&
    (issued === null || (Number.isFinite(issued) && issued <= fetched));
};
/** Compare identical hours, using only runs actually available before the horizon. */
export function compareIcon(
  records: ComparisonRecord[], iconRuns: IconRun[], mosmixRuns: MosmixArchive[], observations: Observation[], now = Date.now(),
) {
  const verify = verificationIndex(observations, now);
  const icons = iconRuns.filter((r) => r.model === "icon_eu" && fresh(r)).sort((a, b) => Date.parse(b.recordedAt) - Date.parse(a.recordedAt));
  const mosmix = mosmixRuns.filter(fresh).sort((a, b) => Date.parse(b.recordedAt) - Date.parse(a.recordedAt));
  // Index once: scanning every run for every hour becomes expensive after a
  // year's archive. Entries retain their actual receipt time for each cutoff.
  const index = <T extends { time: string[] }>(runs: T[]) => {
    const byTime = new Map<number, { run: T; index: number }[]>();
    for (const run of runs) for (let i = 0; i < run.time.length; i++) {
      const time = Date.parse(run.time[i]);
      if (!Number.isFinite(time)) continue;
      const rows = byTime.get(time) ?? [];
      rows.push({ run, index: i });
      byTime.set(time, rows);
    }
    return byTime;
  };
  const iconTimes = index(icons), mosmixTimes = index(mosmix);
  return comparisonLeads.map((lead) => {
    let pairedTemperature = 0, iconTemperatureError = 0, mosmixTemperatureError = 0;
    let pairedDewpoint = 0, iconDewpointError = 0, mosmixDewpointError = 0;
    let pairedVisibility = 0, observedLow = 0, iconHits = 0, iconMisses = 0, iconFalseAlarms = 0, mosmixHits = 0, mosmixMisses = 0, mosmixFalseAlarms = 0;
    let pairedSnow = 0, observedSnow = 0, iconSnowHits = 0, iconSnowMisses = 0, iconSnowFalseAlarms = 0, mosmixSnowHits = 0, mosmixSnowMisses = 0, mosmixSnowFalseAlarms = 0;
    let tafPaired = 0, tafObserved = 0, tafHits = 0, tafMisses = 0, tafFalseAlarms = 0, tafIconHits = 0, tafIconMisses = 0, tafIconFalseAlarms = 0, tafMosmixHits = 0, tafMosmixMisses = 0, tafMosmixFalseAlarms = 0;
    const targets = new Map<number, ComparisonRecord>();
    for (const record of [...records].sort((a, b) => Date.parse(b.recordedAt) - Date.parse(a.recordedAt))) {
      const target = Date.parse(record.forecasts?.find((f) => f.lead === lead)?.target ?? ""), recorded = Date.parse(record.recordedAt);
      if (Number.isFinite(target) && Number.isFinite(recorded) && recorded < target - lead * hour && target <= now - 20 * 60000 && !targets.has(target)) targets.set(target, record);
    }
    for (const [target, row] of targets) {
      const cutoff = target - lead * hour;
      const observed = verify(target);
      if (!observed) continue;
      const i = iconTimes.get(target)?.find((r) => Date.parse(r.run.recordedAt) < cutoff);
      const m = mosmixTimes.get(target)?.find((r) => Date.parse(r.run.recordedAt) < cutoff);
      if (!i || !m) continue;
      const ix = i.index, mx = m.index;
      const temp = observed.conditions.temperature, ti = i.run.values.temperatureC?.[ix], tm = m.run.values.TTT?.[mx];
      if (number(temp) && number(ti) && number(tm)) { pairedTemperature++; iconTemperatureError += Math.abs(ti - temp); mosmixTemperatureError += Math.abs(tm - 273.15 - temp); }
      const dew = observed.conditions.dewpoint, di = i.run.values.dewpointC?.[ix], dm = m.run.values.Td?.[mx];
      if (number(dew) && number(di) && number(dm)) { pairedDewpoint++; iconDewpointError += Math.abs(di - dew); mosmixDewpointError += Math.abs(dm - 273.15 - dew); }
      const visibility = observed.conditions.visibility, vi = i.run.values.visibilityM?.[ix], vm = m.run.values.VV?.[mx];
      if (number(visibility) && number(vi) && vi >= 0 && number(vm) && vm >= 0) {
        pairedVisibility++; const outcome = visibility < 1000, ip = vi < 1000, mp = vm < 1000;
        if (outcome) { observedLow++; if (ip) iconHits++; else iconMisses++; if (mp) mosmixHits++; else mosmixMisses++; }
        else { if (ip) iconFalseAlarms++; if (mp) mosmixFalseAlarms++; }
      }
      const snow = snowStatus(observed.conditions.weather);
      const ip = wmoSnow(i.run.values.weatherCode?.[ix]), mp = wmoSnow(m.run.values.ww?.[mx]);
      if (snow !== null && ip !== null && mp !== null) {
        pairedSnow++;
        if (snow) { observedSnow++; if (ip) iconSnowHits++; else iconSnowMisses++; if (mp) mosmixSnowHits++; else mosmixSnowMisses++; }
        else { if (ip) iconSnowFalseAlarms++; if (mp) mosmixSnowFalseAlarms++; }
        // A TAF "any" condition includes TEMPO and PROB. It is a category,
        // never a numeric probability, and has its own common sample.
        const taf = row.forecasts?.find((f) => f.lead === lead)?.tafSnowAny;
        if (typeof taf === "boolean") {
          tafPaired++;
          if (snow) { tafObserved++; if (taf) tafHits++; else tafMisses++; if (ip) tafIconHits++; else tafIconMisses++; if (mp) tafMosmixHits++; else tafMosmixMisses++; }
          else { if (taf) tafFalseAlarms++; if (ip) tafIconFalseAlarms++; if (mp) tafMosmixFalseAlarms++; }
        }
      }
    }
    return {
      leadHours: lead,
      temperature: { samples: pairedTemperature, iconMaeC: pairedTemperature ? iconTemperatureError / pairedTemperature : null, mosmixMaeC: pairedTemperature ? mosmixTemperatureError / pairedTemperature : null },
      dewpoint: { samples: pairedDewpoint, iconMaeC: pairedDewpoint ? iconDewpointError / pairedDewpoint : null, mosmixMaeC: pairedDewpoint ? mosmixDewpointError / pairedDewpoint : null },
      visibilityBelow1000: { samples: pairedVisibility, observedLow, icon: { hits: iconHits, misses: iconMisses, falseAlarms: iconFalseAlarms }, mosmix: { hits: mosmixHits, misses: mosmixMisses, falseAlarms: mosmixFalseAlarms } },
      snowObserved: { samples: pairedSnow, observedSnow, icon: { hits: iconSnowHits, misses: iconSnowMisses, falseAlarms: iconSnowFalseAlarms }, mosmix: { hits: mosmixSnowHits, misses: mosmixSnowMisses, falseAlarms: mosmixSnowFalseAlarms } },
      snowWithTafAny: { samples: tafPaired, observedSnow: tafObserved, taf: { hits: tafHits, misses: tafMisses, falseAlarms: tafFalseAlarms }, icon: { hits: tafIconHits, misses: tafIconMisses, falseAlarms: tafIconFalseAlarms }, mosmix: { hits: tafMosmixHits, misses: tafMosmixMisses, falseAlarms: tafMosmixFalseAlarms } },
    };
  });
}
