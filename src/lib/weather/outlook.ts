import type { Level, Locale, Operation, Period } from "./model";
import { flightOutlook } from "./presentation";

function quantifiedLikelihood(
  period: Period,
  operation: Operation,
  level: Level,
) {
  if (period[operation].level === level) return null;
  const alternatives = period.scenarios.filter(
    (scenario) => scenario[operation].level === level,
  );
  if (
    !alternatives.length ||
    period.scenarios.some((scenario) => scenario[operation].level === null) ||
    alternatives.some(
      ({ probability }) =>
        probability === null ||
        !Number.isFinite(probability) ||
        probability < 0 ||
        probability > 100,
    )
  )
    return null;
  // Compare stated alternatives; never add their probabilities or turn an
  // unquantified TEMPO/BECMG into a probability for the whole interval.
  return Math.max(...alternatives.map((scenario) => scenario.probability!));
}

// A window describes forecast weather, not the status of any booked flight.
export function hardestWindow(
  periods: Period[],
  operation: Operation,
  now: number,
  hours = 24,
) {
  const until = now + hours * 3600000;
  const chronological = [...periods].sort(
    (a, b) => Date.parse(a.start) - Date.parse(b.start),
  );
  const candidates = chronological
    .filter((p) => Date.parse(p.end) > now && Date.parse(p.start) < until)
    .map((period) => ({
      period,
      level: flightOutlook(period, operation, "en").level,
    }))
    .filter(
      (entry): entry is { period: Period; level: Level } =>
        entry.level !== null,
    );
  if (!candidates.length) return null;
  let coveredUntil = now;
  for (const entry of candidates) {
    if (Date.parse(entry.period.start) > coveredUntil) break;
    coveredUntil = Math.max(coveredUntil, Date.parse(entry.period.end));
  }
  const level = Math.max(...candidates.map((p) => p.level)) as Level;
  let first = candidates.findIndex((p) => p.level === level);
  for (let i = first + 1; i < candidates.length; i++) {
    const candidate = candidates[i];
    if (candidate.level !== level) continue;
    const anchor = candidates[first];
    const base = candidate.period[operation].level ?? 0;
    const anchorBase = anchor.period[operation].level ?? 0;
    const likelihood = quantifiedLikelihood(candidate.period, operation, level);
    const anchorLikelihood = quantifiedLikelihood(
      anchor.period,
      operation,
      level,
    );
    if (
      base > anchorBase ||
      (base === anchorBase &&
        likelihood !== null &&
        anchorLikelihood !== null &&
        likelihood > anchorLikelihood)
    )
      first = i;
  }
  const period = candidates[first].period;
  const start = Math.max(now, Date.parse(period.start));
  let end = Math.min(until, Date.parse(period.end));
  let last = first;
  for (let i = first + 1; i < candidates.length; i++) {
    if (
      candidates[i].level !== level ||
      Date.parse(candidates[i].period.start) !== end
    )
      break;
    end = Math.min(until, Date.parse(candidates[i].period.end));
    last = i;
  }
  const finalPeriod = candidates[last].period;
  const following = chronological[chronological.indexOf(finalPeriod) + 1];
  return {
    period,
    level,
    complete: coveredUntil >= until,
    rightCensored:
      finalPeriod.source === "TAF" &&
      Date.parse(finalPeriod.end) === end &&
      following?.source === "model" &&
      Date.parse(following.start) === end,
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
    funnelCloud: ["Trąba powietrzna", "Funnel cloud"],
    volcanicAsh: ["Pył wulkaniczny", "Volcanic ash"],
    windShear: ["Nagła zmiana wiatru", "Sudden wind changes"],
    thunderstorm: ["Burze", "Thunderstorms"],
    hail: ["Grad", "Hail"],
    squall: ["Szkwał", "Squall"],
    dustStorm: ["Burza pyłowa", "Dust storm"],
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
