import { qualifyForecastAssessment } from "./engine";
import type { Assessment, Conditions, Period, Snapshot } from "./model";

type ForecastSnapshot = Pick<Snapshot, "forecast" | "sources" | "taf">;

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
