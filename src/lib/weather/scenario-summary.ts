import type { Conditions, Operation, Period, Rvr, Scenario } from "./model";
import { visibilityText, windSpeed } from "./presentation";

const reasonFamily: Record<string, string> = {
  veryLowVisibility: "visibility",
  lowVisibility: "visibility",
  reducedVisibility: "visibility",
  lowRvr: "visibility",
  rvrBound: "visibility",
  veryLowCeiling: "ceiling",
  lowCeiling: "ceiling",
  reducedCeiling: "ceiling",
  crosswind: "crosswind",
  variableWind: "crosswind",
};

function lowerKnown(value: number | null, base: number | null) {
  return (
    value !== null &&
    base !== null &&
    Number.isFinite(value) &&
    Number.isFinite(base) &&
    value < base
  );
}

function lowerRvrBound(
  value: number,
  qualifier: Rvr["minQualifier"],
  base: number,
  baseQualifier: Rvr["minQualifier"],
) {
  if (!Number.isFinite(value) || !Number.isFinite(base)) return false;
  if (qualifier === baseQualifier) return value < base;
  // Unlike bounds can only be ordered when they do not overlap. Never turn
  // "above" or "below" a reported distance into an exact measurement.
  if (qualifier === "P" || baseQualifier === "M") return false;
  return (
    value < base ||
    (value === base && (qualifier === "M" || baseQualifier === "P"))
  );
}

function worseReadings(value: Conditions, base: Conditions) {
  if (
    lowerKnown(value.visibility, base.visibility) &&
    visibilityText(value.visibility, "en") !==
      visibilityText(base.visibility, "en")
  )
    return true;
  if (
    lowerKnown(value.ceiling, base.ceiling) &&
    Math.round(value.ceiling! * 0.3048) < Math.round(base.ceiling! * 0.3048)
  )
    return true;
  if (
    value.rvr.some((reading) => {
      const previous = base.rvr.find((r) => r.runway === reading.runway);
      return (
        previous &&
        (lowerRvrBound(
          reading.min,
          reading.minQualifier,
          previous.min,
          previous.minQualifier,
        ) ||
          (reading.max !== null &&
            previous.max !== null &&
            lowerRvrBound(
              reading.max,
              reading.maxQualifier,
              previous.max,
              previous.maxQualifier,
            )))
      );
    })
  )
    return true;
  if (!value.wind || !base.wind) return false;
  const higherWind = (next: number, previous: number) =>
    lowerKnown(previous, next) && windSpeed(next) !== windSpeed(previous);
  return (
    higherWind(value.wind.speed, base.wind.speed) ||
    (value.wind.gust !== null &&
      higherWind(value.wind.gust, base.wind.gust ?? base.wind.speed))
  );
}

export function selectScenario(
  period: Period,
  operation: Operation,
): { primary: Scenario | null; others: Scenario[] } {
  const base = period[operation];
  let primaryIndex = -1;
  let highest = base.level;

  // An unknown prevailing assessment does not establish a safe baseline.
  if (highest !== null) {
    for (let i = 0; i < period.scenarios.length; i++) {
      const level = period.scenarios[i][operation].level;
      if (level !== null && level > highest) {
        primaryIndex = i;
        highest = level;
      }
    }
    if (primaryIndex === -1) {
      const baseHazards = new Set(
        base.reasons.map((reason) => reasonFamily[reason] ?? reason),
      );
      primaryIndex = period.scenarios.findIndex(
        (scenario) =>
          scenario[operation].level === base.level &&
          (worseReadings(scenario.conditions, period.conditions) ||
            scenario[operation].reasons.some(
              (reason) =>
                reason !== "missing" &&
                !baseHazards.has(reasonFamily[reason] ?? reason),
            )),
      );
    }
  }

  return {
    primary: primaryIndex === -1 ? null : period.scenarios[primaryIndex],
    others: period.scenarios.filter((_, index) => index !== primaryIndex),
  };
}
