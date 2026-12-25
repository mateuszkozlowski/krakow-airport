import type { Conditions, Operation, Period, Snapshot } from "./model";
import { flightOutlook } from "./presentation";

export type WeatherAdvice = {
  timing: "selected" | "current" | "upcoming";
  at: string;
  guide: "fog" | "delay";
};

const minute = 60000;
const hour = 60 * minute;
const severe = (level: number | null) => level !== null && level >= 3;

function recent(at: string | null, now: number, limit: number, strict = false) {
  const age = now - Date.parse(at ?? "");
  return (
    Number.isFinite(age) && age >= 0 && (strict ? age < limit : age <= limit)
  );
}

function freshForecast(
  snapshot: Snapshot,
  source: Period["source"],
  at: number,
  now: number,
) {
  const status = snapshot.sources[source === "TAF" ? "taf" : "model"];
  if (status.state !== "fresh") return false;
  if (source === "model") return recent(status.fetchedAt, now, hour, true);
  const end = Date.parse(snapshot.taf?.end ?? "");
  return (
    recent(status.fetchedAt, now, 30 * minute) &&
    snapshot.taf !== null &&
    recent(snapshot.taf.issued, now, 12 * hour) &&
    end > now &&
    at < end
  );
}

function hasFog(conditions: Conditions) {
  return conditions.weather.some((code) =>
    /^(?:[-+])?(?:VC)?(?:MI|PR|BC|FZ)?(?:FG|BR)$/.test(code),
  );
}

function forecastGuide(
  period: Period,
  operation: Operation,
): WeatherAdvice["guide"] {
  return (severe(period[operation].level) && hasFog(period.conditions)) ||
    period.scenarios.some(
      (scenario) =>
        severe(scenario[operation].level) && hasFog(scenario.conditions),
    )
    ? "fog"
    : "delay";
}

// Classify useful reading about weather risk, never an individual flight's status.
export function weatherAdvice(
  snapshot: Snapshot,
  operation: Operation,
  selected: string | null,
  now: number,
): WeatherAdvice | null {
  if (!Number.isFinite(new Date(now).getTime())) return null;
  const periods = snapshot.forecast.filter((period) => {
    const start = Date.parse(period.start);
    const end = Date.parse(period.end);
    return (
      Number.isFinite(start) && Number.isFinite(end) && end > start && end > now
    );
  });
  const selectedAt = Date.parse(selected ?? "");
  if (selectedAt >= now && selectedAt <= now + 48 * hour) {
    const period = periods.find(
      (candidate) =>
        Date.parse(candidate.start) <= selectedAt &&
        selectedAt < Date.parse(candidate.end) &&
        freshForecast(snapshot, candidate.source, selectedAt, now) &&
        severe(flightOutlook(candidate, operation, "en").level),
    );
    if (period)
      return {
        timing: "selected",
        at: new Date(selectedAt).toISOString(),
        guide: forecastGuide(period, operation),
      };
  }

  const observed = snapshot.observed;
  if (
    observed &&
    snapshot.sources.metar.state === "fresh" &&
    recent(observed.at, now, 90 * minute) &&
    recent(snapshot.sources.metar.fetchedAt, now, 10 * minute) &&
    severe(snapshot.current[operation].level)
  )
    return {
      timing: "current",
      at: observed.at,
      guide: hasFog(observed.conditions) ? "fog" : "delay",
    };

  const upcoming = periods
    .filter((period) => {
      const start = Date.parse(period.start);
      const at = Math.max(start, now);
      return (
        start <= now + 6 * hour &&
        freshForecast(snapshot, period.source, at, now) &&
        severe(flightOutlook(period, operation, "en").level)
      );
    })
    .sort(
      (a, b) =>
        Math.max(Date.parse(a.start), now) - Math.max(Date.parse(b.start), now),
    )[0];
  return upcoming
    ? {
        timing: "upcoming",
        at: new Date(Math.max(Date.parse(upcoming.start), now)).toISOString(),
        guide: forecastGuide(upcoming, operation),
      }
    : null;
}
