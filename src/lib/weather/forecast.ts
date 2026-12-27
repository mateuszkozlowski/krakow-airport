import { assess, defaultConfig, qualifyForecastAssessment, type RiskConfig } from "./engine";
import type { Assessment, Conditions, Period, Snapshot } from "./model";

type ForecastSnapshot = Pick<Snapshot, "forecast" | "sources" | "taf">;

// TAF takes precedence, but a future start or a real gap must not hide an
// otherwise fresh model forecast. Split model intervals at TAF boundaries.
export function mergeForecastCoverage(taf: Period[], model: Period[]): Period[] {
  const valid = (p: Period) => Number.isFinite(Date.parse(p.start)) &&
    Number.isFinite(Date.parse(p.end)) && Date.parse(p.end) > Date.parse(p.start);
  const primary = taf.filter(valid).slice().sort((a, b) => Date.parse(a.start) - Date.parse(b.start));
  const fallback: Period[] = [];
  for (const period of model.filter(valid)) {
    let segments = [{ start: Date.parse(period.start), end: Date.parse(period.end) }];
    for (const preferred of primary) {
      const start = Date.parse(preferred.start), end = Date.parse(preferred.end);
      segments = segments.flatMap((segment) => {
        if (end <= segment.start || start >= segment.end) return [segment];
        return [
          ...(start > segment.start ? [{ start: segment.start, end: start }] : []),
          ...(end < segment.end ? [{ start: end, end: segment.end }] : []),
        ];
      });
    }
    fallback.push(...segments.map(({ start, end }) => ({
      ...period, start: new Date(start).toISOString(), end: new Date(end).toISOString(),
    })));
  }
  return [...primary, ...fallback].sort((a, b) => Date.parse(a.start) - Date.parse(b.start));
}

// A TAF carries no hourly temperature, so de-icing would vanish between the
// METAR and the model hours. Borrow temperature and dew point from the model
// for departures only; visibility, cloud, wind and weather stay as in the TAF.
export function withModelTemperature(taf: Period[], model: Period[], config: RiskConfig = defaultConfig): Period[] {
  return taf.map((period) => {
    const at = Date.parse(period.start);
    const hour = model.find((m) => Date.parse(m.start) <= at && at < Date.parse(m.end))?.conditions;
    if (!hour || hour.temperature === null || period.conditions.temperature !== null) return period;
    // Whole degrees near the 3 °C limit, as in METAR, so 3.1 °C does not switch
    // de-icing off for one hour. Around zero the exact value decides about frost.
    const temperature = hour.temperature > 1 ? Math.round(hour.temperature) : hour.temperature;
    const fill = (c: Conditions): Conditions => ({ ...c, temperature, dewpoint: hour.dewpoint });
    const conditions = fill(period.conditions);
    return {
      ...period,
      conditions,
      departure: assess(conditions, "departure", config),
      scenarios: period.scenarios.map((scenario) => {
        const c = fill(scenario.conditions);
        return { ...scenario, conditions: c, departure: assess(c, "departure", config) };
      }),
    };
  });
}

function freshForecast(
  snapshot: ForecastSnapshot,
  period: Period,
  now: number,
  at: number,
) {
  const minute = 60000;
  const source = snapshot.sources[period.source === "TAF" ? "taf" : "model"];
  const fetchedAge = now - Date.parse(source.fetchedAt ?? "");
  if (
    source.state !== "fresh" ||
    !Number.isFinite(fetchedAge) ||
    fetchedAge < 0
  )
    return false;
  if (period.source === "model") return fetchedAge < 60 * minute;
  const issuedAge = now - Date.parse(snapshot.taf?.issued ?? "");
  const end = Date.parse(snapshot.taf?.end ?? "");
  return (
    fetchedAge <= 30 * minute &&
    Number.isFinite(issuedAge) &&
    issuedAge >= 0 &&
    issuedAge <= 12 * 60 * minute &&
    end > now &&
    at < end
  );
}

// Shared source/coverage gate for page, timeline and share-card assessments.
export function shareForecastPeriod(
  snapshot: ForecastSnapshot,
  selected: string | null,
  now: number,
): Period | null {
  const at = Date.parse(selected ?? "");
  if (
    !Number.isFinite(now) ||
    !Number.isFinite(at) ||
    at < now ||
    at > now + 48 * 3600000
  )
    return null;
  const period = snapshot.forecast.find((candidate) => {
    const start = Date.parse(candidate.start);
    const end = Date.parse(candidate.end);
    return (
      Number.isFinite(start) &&
      Number.isFinite(end) &&
      end > start &&
      start <= at &&
      at < end
    );
  });
  return period && freshForecast(snapshot, period, now, at) ? period : null;
}

function missingAssessment(): Assessment {
  return {
    level: null,
    reasons: ["missing"],
    crosswind: null,
    basis: "missing",
  };
}

function missingConditions(): Conditions {
  return {
    visibility: null,
    ceiling: null,
    wind: null,
    weather: [],
    temperature: null,
    dewpoint: null,
    rvr: [],
    cavok: false,
  };
}

// Keep the original UTC intervals and real gaps. Ineligible weather must not
// retain coloured risk, scenario warnings or stale readings in another view.
export function displayForecast(
  snapshot: ForecastSnapshot,
  now: number,
): Period[] {
  return snapshot.forecast.map((period) => {
    const at = new Date(Math.max(Date.parse(period.start), now));
    if (
      Number.isFinite(at.getTime()) &&
      shareForecastPeriod(snapshot, at.toISOString(), now) === period
    ) {
      const arrival = qualifyForecastAssessment(
        period.arrival,
        period.conditions,
        "arrival",
        period.source,
      );
      return arrival === period.arrival ? period : { ...period, arrival };
    }
    return {
      ...period,
      conditions: missingConditions(),
      arrival: missingAssessment(),
      departure: missingAssessment(),
      scenarios: period.scenarios.map((scenario) => ({
        ...scenario,
        conditions: missingConditions(),
        arrival: missingAssessment(),
        departure: missingAssessment(),
      })),
    };
  });
}
