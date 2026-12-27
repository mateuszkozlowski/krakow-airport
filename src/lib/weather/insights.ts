import { currentView } from "./current-view";
import { shareForecastPeriod } from "./forecast";
import type { Locale, Operation, Period, Snapshot } from "./model";
import { flightOutlook, runwayVisibility } from "./presentation";
import { visibilityTrend } from "./visibility-trend";

export type WeatherChange = { at: string; kind: "fog" | "worse" | "better"; text: string };
export type WeatherInsights = {
  trend: string | null;
  rvr: string | null;
  changes: { arr: WeatherChange[]; dep: WeatherChange[] };
};

function hasLocalFog(period: Period, operation: Operation, level: number) {
  const groups = [{ conditions: period.conditions, assessment: period[operation] }, ...period.scenarios.map((s) => ({ conditions: s.conditions, assessment: s[operation] }))];
  return groups.some(({ conditions, assessment }) =>
    assessment.level === level &&
    assessment.reasons.some((reason) => /^(?:veryLowVisibility|lowVisibility|reducedVisibility)$/.test(reason)) &&
    conditions.weather.some((code) => /^[+-]?(?:MI|BC|PR|FZ)?FG$/.test(code)),
  );
}

function changeText(kind: WeatherChange["kind"], at: string, locale: Locale) {
  const date = new Date(at);
  const time = new Intl.DateTimeFormat(locale === "pl" ? "pl-PL" : "en-GB", { timeZone: "Europe/Warsaw", hour: "2-digit", minute: "2-digit" }).format(date);
  const day = new Intl.DateTimeFormat(locale === "pl" ? "pl-PL" : "en-GB", { timeZone: "Europe/Warsaw", day: "numeric", month: "short" }).format(date).replace(/\.$/, "");
  const label = locale === "pl"
    ? { fog: "Możliwa mgła", worse: "Możliwe pogorszenie", better: "Możliwa poprawa" }[kind]
    : { fog: "Fog possible", worse: "Conditions may worsen", better: "Conditions may improve" }[kind];
  return `${label} · ${day}, ${time}`;
}

// Only compare contiguous, fresh TAF intervals. A boundary is a forecast
// window, not a prediction that weather changes exactly at that instant.
export function forecastChanges(snapshot: Snapshot, operation: Operation, locale: Locale, now: number): WeatherChange[] {
  if (!Number.isFinite(now)) return [];
  const result: WeatherChange[] = [];
  let previous: { end: number; level: number } | null = null;
  const periods = [...snapshot.forecast].sort((a, b) => Date.parse(a.start) - Date.parse(b.start));
  for (const period of periods) {
    const start = Date.parse(period.start), end = Date.parse(period.end);
    if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) { previous = null; continue; }
    if (end <= now) continue;
    if (start > now + 24 * 3600000) break;
    const check = Math.max(start, now);
    if (period.source !== "TAF" || shareForecastPeriod(snapshot, new Date(check).toISOString(), now) !== period || period.scenarios.some((s) => s[operation].level === null)) {
      previous = null;
      continue;
    }
    const level = flightOutlook(period, operation, locale).level;
    if (level === null) { previous = null; continue; }
    if (previous && previous.end === start && start > now && level !== previous.level && (level >= 2 || previous.level >= 2)) {
      const kind = level < previous.level ? "better" : hasLocalFog(period, operation, level) ? "fog" : "worse";
      const at = new Date(start).toISOString();
      result.push({ at, kind, text: changeText(kind, at, locale) });
    }
    previous = { end, level };
  }
  return result;
}

export function weatherInsights(snapshot: Snapshot, locale: Locale, now: number): WeatherInsights {
  const fresh = currentView(snapshot, "arrival", locale, now).fresh;
  const trend = fresh ? visibilityTrend(snapshot.history, snapshot.observed, new Date(now).toISOString()) : null;
  let trendText: string | null = null;
  if (trend && trend.direction !== "steady") {
    const duration = trend.minutes % 60 === 0
      ? locale === "pl" ? `${trend.minutes / 60} godz.` : `${trend.minutes / 60} hr`
      : locale === "pl" ? `${trend.minutes} min` : `${trend.minutes} min`;
    const label = locale === "pl"
      ? { improving: "wzrosła", worsening: "spadła", variable: "zmieniała się" }[trend.direction]
      : { improving: "rose", worsening: "fell", variable: "varied" }[trend.direction];
    trendText = locale === "pl" ? `${label} w ciągu ${duration}` : `${label} over ${duration}`;
  }
  const readings = fresh ? snapshot.observed?.conditions.rvr ?? [] : [];
  const valid = readings.filter((r) => /^\d{2}[LCR]?$/.test(r.runway) && Number.isFinite(r.min) && r.min >= 0 && (r.max === null || Number.isFinite(r.max) && r.max >= r.min));
  const rvr = valid.length
    ? `${locale === "pl" ? "Wzdłuż pasa" : "Along runway"} ${valid.map((r) => `${r.runway}: ${runwayVisibility(r, locale)}`).join(" · ")}`
    : null;
  return { trend: trendText, rvr, changes: { arr: forecastChanges(snapshot, "arrival", locale, now), dep: forecastChanges(snapshot, "departure", locale, now) } };
}
