import type { Assessment, Conditions, Level, Operation } from "./model";
import { validRvrReadings } from "./rvr";

// Advisory weather bands, NOT aircraft operating limits or an airport-open status.
// METAR wind uses true north; runway 07/25 has approximately 078°/258° true.
export interface RiskConfig {
  runwayTrue: number;
  arrivalRvr: number;
  departureRvr: number;
  ceilingFt: number;
  surface: "unknown" | "dry" | "wet" | "contaminated";
  /** Start of CAT II operations; null keeps the CAT I limits. */
  cat2From?: string | null;
}
// ULC, 11 December 2026: CAT II operations at EPKK from 21 January 2027 lower
// the RVR minimum from 550 to 300 m and the decision height from 200 to 100 ft.
// https://ulc.gov.pl/aktualnosci/ils-kategorii-ii-na-lotnisku-krakow-balice
export const cat2From = "2027-01-21T00:00:00Z";
export const defaultConfig: RiskConfig = {
  runwayTrue: 78,
  arrivalRvr: 550,
  // AIP Polska, AD 2 EPKK 6.2.4: take-off RVR minimum under LVP is 350 m.
  departureRvr: 350,
  ceilingFt: 200,
  surface: "unknown",
  cat2From,
};
// The limits depend on the hour being assessed, not on today's date: a 48-hour
// forecast can start under CAT I and end under CAT II. Between the two limits
// the level is 3, because not every aircraft and crew may use CAT II.
export function configAt(config: RiskConfig, at: string | number | Date): RiskConfig {
  const from = Date.parse(config.cat2From ?? "");
  return Number.isFinite(from) && new Date(at).getTime() >= from
    ? {
        ...config,
        arrivalRvr: Math.min(config.arrivalRvr, 300),
        ceilingFt: Math.min(config.ceilingFt, 100),
      }
    : config;
}
export function crosswind(conditions: Conditions, heading = 78): number | null {
  const w = conditions.wind;
  if (!w) return null;
  const speed = Math.max(w.speed, w.gust ?? 0);
  if (w.direction === null || w.variable) return speed;
  const directions = [w.direction];
  if (w.from !== undefined && w.to !== undefined) {
    const arc = (w.to - w.from + 360) % 360;
    for (let n = 0; n <= arc; n++) directions.push((w.from + n) % 360);
  }
  return Math.max(
    ...directions.map(
      (d) => Math.abs(Math.sin(((d - heading) * Math.PI) / 180)) * speed,
    ),
  );
}
export function assess(
  c: Conditions | null,
  operation: Operation,
  config = defaultConfig,
): Assessment {
  if (!c)
    return {
      level: null,
      reasons: ["missing"],
      crosswind: null,
      basis: "missing",
    };
  const readings = validRvrReadings(c.rvr);
  let level: Level | null =
    c.visibility !== null || readings.length || c.cavok ? 1 : null;
  const reasons: string[] = level === null ? ["missing"] : [];
  let independentLevel: Level = 1;
  const add = (value: Level, reason: string, visibility = false) => {
    level = Math.max(level ?? 1, value) as Level;
    if (!visibility) independentLevel = Math.max(independentLevel, value) as Level;
    if (!reasons.includes(reason)) reasons.push(reason);
  };
  const basis = readings.length
    ? "rvr"
    : c.visibility !== null || c.cavok
      ? "visibility"
      : "missing";
  // The active runway and touchdown/midpoint/stop-end readings are not available.
  // Use the lowest reported reading cautiously and state this limitation in the UI.
  // M means strictly less than the reported limit. A value exactly at a
  // threshold is therefore in the more severe band, unlike an exact reading.
  const distance = readings.length
    ? Math.min(...readings.map((r) => r.minQualifier === "M" ? r.min - 0.001 : r.min))
    : c.visibility;
  const threshold =
    operation === "arrival" ? config.arrivalRvr : config.departureRvr;
  if (distance !== null) {
    if (distance < threshold)
      add(4, basis === "rvr" ? "lowRvr" : "veryLowVisibility", true);
    else if (distance < (operation === "arrival" ? 1000 : 550))
      add(3, "lowVisibility", true);
    else if (distance < 1500) add(2, "reducedVisibility", true);
  }
  // Fog around a clear runway can drift onto it within minutes, so a good
  // runway reading alone does not make the conditions good.
  if (basis === "rvr" && c.visibility !== null && c.visibility < 1000)
    add(2, "reducedVisibility", true);
  if (readings.some((r) => r.minQualifier === "M" && r.min <= 1500)) reasons.push("rvrBound");
  if (operation === "arrival" && c.ceiling !== null) {
    if (c.ceiling < config.ceilingFt) add(4, "veryLowCeiling");
    else if (c.ceiling < 500) add(3, "lowCeiling");
    else if (c.ceiling < 1000) add(2, "reducedCeiling");
  }
  // VC means within about 16 km, not over the runway. Only a storm or a funnel
  // cloud matters at that distance. RE (recent) weather has already ended.
  const here = c.weather.filter((code) => !/^(?:VC|RE)/.test(code));
  const nearby = c.weather.filter((code) => code.startsWith("VC"));
  if (here.some((code) => code.includes("TS"))) add(3, "thunderstorm");
  else if (nearby.some((code) => code.includes("TS"))) add(2, "thunderstorm");
  if (here.some((code) => code.includes("FC"))) add(4, "funnelCloud");
  else if (nearby.some((code) => code.includes("FC"))) add(3, "funnelCloud");
  if (here.some((code) => code.includes("VA"))) add(4, "volcanicAsh");
  if (here.some((code) => code.includes("GR"))) add(3, "hail");
  if (here.some((code) => code.includes("SQ"))) add(3, "squall");
  if (here.some((code) => /^\+?(?:DS|SS)$/.test(code))) add(3, "dustStorm");
  if (c.windShear) add(3, "windShear");
  // The FAA holdover tables cover freezing drizzle and light freezing rain, but
  // give no protection time for moderate or heavy freezing rain.
  // https://www.faa.gov/other_visit/aviation_industry/airline_operators/airline_safety/deicing
  if (here.some((code) => /^[^-]*FZ(?:RA|UP)/.test(code))) add(4, "freezingRain");
  else if (here.some((code) => /FZ(?:RA|DZ|UP)/.test(code))) add(3, "freezingRain");
  // Aircraft are de-iced before take-off, so this must not worsen arrivals.
  if (operation === "departure" && here.some((code) => code.includes("FZFG")))
    add(2, "deicing");
  // Ice pellets of more than light intensity restrict take-off like heavy snow.
  if (here.some((code) => /SN|SG|PL|GS/.test(code)))
    add(here.some((code) => /^\+.*SN|^[^-]*PL/.test(code)) ||
      // Small hail counts as ice pellets when aircraft are de-iced.
      (operation === "departure" && c.temperature !== null && c.temperature <= 3 &&
        here.some((code) => /^[^-]*GS/.test(code)))
      ? 3 : 2, "snow");
  if (c.snowfallCm !== null && c.snowfallCm !== undefined && c.snowfallCm >= 1)
    add(3, "heavySnow");
  if (
    operation === "departure" &&
    c.temperature !== null &&
    c.temperature <= 3 &&
    (here.some((code) => /RA|DZ|SN|SG|GS|PL|UP|FG/.test(code)) ||
      (c.dewpoint !== null &&
        c.temperature <= 0 &&
        c.temperature - c.dewpoint < 1))
  )
    add(2, "deicing");
  if (here.some((code) => /\+.*RA/.test(code))) add(2, "heavyRain");
  const cross = crosswind(c, config.runwayTrue);
  const band =
    config.surface === "contaminated" ? 15 : config.surface === "wet" ? 25 : 30;
  const slippery = here.some((code) => /SN|SG|PL|GS|FZ(?:RA|DZ|UP)/.test(code));
  if (cross !== null && cross >= (slippery ? Math.min(band, 25) : band))
    add(3, c.wind?.variable ? "variableWind" : "crosswind");
  else if (cross !== null && cross >= band - 10)
    add(2, c.wind?.variable ? "variableWind" : "crosswind");
  const strongest = c.wind ? Math.max(c.wind.speed, c.wind.gust ?? 0) : 0;
  if (strongest >= 40) add(strongest >= 50 ? 3 : 2, "strongWind");
  // A censored reading on both sides of the operating advisory threshold
  // cannot establish which side applies. Keep a separately observed severe
  // hazard, but never turn an ambiguous RVR into a definite coloured band.
  const certainlyBelow = readings.some((r) =>
    (r.minQualifier === "M" ? r.min <= threshold : r.minQualifier === null && r.min < threshold) ||
    (r.max !== null && (r.maxQualifier === "M" ? r.max <= threshold : r.maxQualifier === null && r.max < threshold)),
  );
  const uncertain = readings.some((r) =>
    r.minQualifier === "M" && r.min > threshold || r.minQualifier === "P" && r.min < threshold,
  );
  if (uncertain && !certainlyBelow && independentLevel < 4) level = null;
  return {
    level,
    reasons,
    crosswind: cross === null ? null : Math.round(cross),
    basis,
  };
}

// Area-model visibility alone cannot establish favourable arrival conditions.
export function qualifyForecastAssessment(
  assessment: Assessment,
  conditions: Conditions,
  operation: Operation,
  source: "TAF" | "model",
): Assessment {
  return source === "model" &&
    operation === "arrival" &&
    conditions.ceiling === null &&
    !conditions.cavok &&
    assessment.level === 1
    ? {
        ...assessment,
        level: null,
        reasons: [...assessment.reasons, "missingCeiling"],
      }
    : assessment;
}
