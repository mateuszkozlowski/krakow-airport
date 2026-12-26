import type { Level, Locale, Operation, Period } from "./model";
import { flightOutlook } from "./presentation";

// A window describes forecast weather, not the status of any booked flight.
export function hardestWindow(
  periods: Period[],
  operation: Operation,
  now: number,
  hours = 24,
) {
  const until = now + hours * 3600000;
  const candidates = periods
    .filter((p) => Date.parse(p.end) > now && Date.parse(p.start) < until)
    .map((period) => ({
      period,
      level: flightOutlook(period, operation, "en").level,
    }))
    .filter(
      (entry): entry is { period: Period; level: Level } =>
        entry.level !== null,
    )
    .sort((a, b) => Date.parse(a.period.start) - Date.parse(b.period.start));
  if (!candidates.length) return null;
  let coveredUntil = now;
  for (const entry of candidates) {
    if (Date.parse(entry.period.start) > coveredUntil) break;
    coveredUntil = Math.max(coveredUntil, Date.parse(entry.period.end));
  }
  const level = Math.max(...candidates.map((p) => p.level)) as Level;
  const first = candidates.findIndex((p) => p.level === level);
  const period = candidates[first].period;
  const start = Math.max(now, Date.parse(period.start));
  let end = Math.min(until, Date.parse(period.end));
  for (let i = first + 1; i < candidates.length; i++) {
    if (
      candidates[i].level !== level ||
      Date.parse(candidates[i].period.start) !== end
    )
      break;
    end = Math.min(until, Date.parse(candidates[i].period.end));
  }
  return {
    period,
    level,
    complete: coveredUntil >= until,
    start: new Date(start).toISOString(),
    end: new Date(end).toISOString(),
  };
}

export function outlookReason(
  period: Period | null | undefined,
  operation: Operation,
  locale: Locale,
) {
  if (!period) return null;
  const effective = flightOutlook(period, operation, locale).level;
  if (effective === null || effective === 1) return null;
  const alternative = period.scenarios.find(
    (s) =>
      s[operation].level === effective &&
      effective > (period[operation].level ?? 0),
  );
  const assessment = alternative?.[operation] ?? period[operation];
  const labels: Record<string, [string, string]> = {
    freezingRain: ["Marznący opad", "Freezing precipitation"],
    windShear: ["Nagła zmiana wiatru", "Sudden wind changes"],
    thunderstorm: ["Burze", "Thunderstorms"],
    heavySnow: ["Intensywny śnieg", "Heavy snow"],
    lowRvr: ["Słaba widzialność wzdłuż pasa", "Poor runway visibility"],
    veryLowVisibility: ["Słaba widzialność", "Poor visibility"],
    veryLowCeiling: ["Niskie chmury", "Low clouds"],
    lowVisibility: ["Słaba widzialność", "Poor visibility"],
    lowCeiling: ["Niskie chmury", "Low clouds"],
    crosswind: ["Boczny wiatr", "Crosswind"],
    variableWind: ["Silny, zmienny wiatr", "Strong, changing wind"],
    strongWind: ["Silny wiatr", "Strong wind"],
    snow: ["Śnieg", "Snow"],
    deicing: ["Możliwe odladzanie", "Deicing may be needed"],
    reducedVisibility: ["Słaba widzialność", "Poor visibility"],
    reducedCeiling: ["Niskie chmury", "Low clouds"],
    heavyRain: ["Silny deszcz", "Heavy rain"],
  };
  const code = Object.keys(labels).find((code) =>
    assessment.reasons.includes(code),
  );
  if (!code) return null;
  const reason = labels[code][locale === "pl" ? 0 : 1];
  const probability = alternative?.probability;
  const probabilityText =
    probability !== null && probability !== undefined
      ? locale === "pl"
        ? ` · ${probability}% szans`
        : ` · ${probability}% chance`
      : "";
  const prefix =
    !alternative || code === "deicing"
      ? ""
      : alternative.kind === "BECMG"
        ? locale === "pl"
          ? "Możliwa zmiana: "
          : "Possible change: "
        : alternative.kind.includes("TEMPO")
          ? locale === "pl"
            ? "Okresowo: "
            : "At times: "
          : locale === "pl"
            ? "Możliwe: "
            : "Possible: ";
  return {
    code,
    text:
      (prefix
        ? prefix + reason.charAt(0).toLocaleLowerCase(locale) + reason.slice(1)
        : reason) + probabilityText,
  };
}
