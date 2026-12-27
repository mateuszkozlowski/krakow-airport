import {
  parseMetar,
  parseTAF,
  parseTAFAsForecast,
  getCompositeForecastForDate,
  WeatherChangeType,
  SpeedUnit,
  DistanceUnit,
} from "metar-taf-parser";
import type {
  IAbstractWeatherContainer,
  IForecastContainer,
  Forecast,
  IMetarDated,
} from "metar-taf-parser";
import type { Conditions, Observation, Period, Rvr, Scenario } from "./model";
import { assess, configAt, defaultConfig, type RiskConfig } from "./engine";

export function parseRvr(raw: string): Rvr[] {
  const result: Rvr[] = [];
  const pattern =
    /(?:^|\s)R(\d{2}[LCR]?)\/([MP]?)(\d{4})(?:V([MP]?)(\d{4}))?(FT)?([UDN])?(?=\s|$)/g;
  // RVR after a TREND or in remarks is not the current METAR measurement.
  const body = raw.split(/\s+(?:BECMG|TEMPO|NOSIG|RMK)\b/)[0];
  for (const m of body.matchAll(pattern)) {
    const factor = m[6] ? 0.3048 : 1;
    result.push({
      runway: m[1],
      min: Math.round(Number(m[3]) * factor),
      max: m[5] ? Math.round(Number(m[5]) * factor) : null,
      minQualifier: (m[2] || null) as Rvr["minQualifier"],
      maxQualifier: (m[4] || null) as Rvr["maxQualifier"],
      trend: m[7] || null,
    });
  }
  return result;
}
export function normalize(
  p: IAbstractWeatherContainer,
  inherited?: Conditions,
): Conditions {
  const wind = p.wind;
  const factor =
    wind?.unit === SpeedUnit.MetersPerSecond
      ? 1.94384
      : wind?.unit === SpeedUnit.KilometersPerHour
        ? 0.539957
        : 1;
  const clouds = p.clouds
    .filter(
      (c) => ["BKN", "OVC"].includes(c.quantity) && c.height !== undefined,
    )
    .map((c) => c.height!);
  const raw =
    "raw" in p && typeof p.raw === "string"
      ? p.raw
      : "message" in p && typeof p.message === "string"
        ? p.message
        : "";
  // A ceiling inside a METAR trend or remark is not the current one.
  const zeroCeiling = /\b(?:BKN|OVC|VV)000\b/.test("message" in p ? raw.split(/\s+(?:BECMG|TEMPO|NOSIG|RMK)\b/)[0] : raw);
  const ceiling = zeroCeiling
    ? 0
    : p.verticalVisibility !== undefined
      ? p.verticalVisibility
      : clouds.length
        ? Math.min(...clouds)
        : null;
  const visibility = p.cavok
    ? 10000
    : p.visibility
      ? p.visibility.value * (p.visibility.unit === "SM" ? 1609.344 : 1)
      : (inherited?.visibility ?? null);
  return {
    visibility,
    ceiling: p.cavok
      ? null
      : zeroCeiling || p.clouds.length || p.verticalVisibility !== undefined
        ? ceiling
        : (inherited?.ceiling ?? null),
    wind: wind
      ? {
          direction: wind.degrees ?? null,
          variable: wind.direction === "VRB",
          speed: wind.speed * factor,
          gust: wind.gust === undefined ? null : wind.gust * factor,
          from: wind.minVariation,
          to: wind.maxVariation,
        }
      : (inherited?.wind ?? null),
    weather: p.cavok
      ? []
      : p.weatherConditions.length
        ? p.weatherConditions
            .filter((w) => !w.phenomenons.includes("NSW" as never))
            .map(
              (w) =>
                `${w.intensity ?? ""}${w.descriptive ?? ""}${w.phenomenons.join("")}`,
            )
        : (inherited?.weather ?? []),
    temperature: null,
    dewpoint: null,
    rvr: [],
    cavok: !!p.cavok,
    windShear: !!p.windShear || !!inherited?.windShear,
  };
}
export function observation(raw: string, issued: string): Observation {
  const p: IMetarDated = parseMetar(raw, { issued: new Date(issued) });
  if (p.station !== "EPKK" || p.nil)
    throw new Error("Invalid EPKK observation");
  const conditions = normalize(p);
  conditions.temperature = p.temperature ?? null;
  conditions.dewpoint = p.dewPoint ?? null;
  // EPKK has one runway, designated 07/25. Ignore unrelated runway groups.
  conditions.rvr = parseRvr(raw).filter((reading) => /^(?:07|25)$/.test(reading.runway));
  // The parser drops unusual groups such as TSFZRA. Split them into known codes,
  // otherwise freezing rain in a storm would look like good weather.
  const known = /^(?:DZ|RA|SN|SG|PL|GR|GS|UP|FG|FC|SQ)$/;
  for (const token of raw.split(/\s+(?:BECMG|TEMPO|NOSIG|RMK)\b/)[0].split(/\s+/)) {
    const [, sign, body] = /^([+-]?)((?:[A-Z]{2}){2,5})$/.exec(token) ?? [];
    if (!body || conditions.weather.includes(token)) continue;
    const pairs = body.match(/../g)!;
    if (!pairs.every((pair) => /^(?:TS|FZ|SH)$/.test(pair) || known.test(pair)) || !pairs.some((pair) => known.test(pair))) continue;
    if (pairs.includes("TS")) conditions.weather.push("TS");
    let freezing = false;
    for (const pair of pairs) {
      if (pair === "FZ") freezing = true;
      else if (known.test(pair)) {
        conditions.weather.push(`${sign}${freezing ? "FZ" : ""}${pair}`);
        freezing = false;
      }
    }
  }
  // The parser does not expose the wind-shear group of a METAR.
  if (/\bWS (?:ALL RWYS?|R(?:WY)?(?:07|25))\b/.test(raw.split(/\s+(?:BECMG|TEMPO|NOSIG|RMK)\b/)[0]))
    conditions.windShear = true;
  return { at: new Date(issued).toISOString(), raw, conditions };
}
export function parseTaf(raw: string, issued: string): IForecastContainer {
  const p = parseTAFAsForecast(raw, { issued: new Date(issued) });
  if (p.station !== "EPKK" || p.nil || p.canceled || !p.forecast.length)
    throw new Error("Invalid EPKK TAF");
  // The forecast helper retains pre-CAVOK fields behind its CAVOK flag.
  // Once a later change removes that flag, old fog/cloud/visibility can return.
  // Preserve explicit change groups so inheritance starts from cleared fields.
  const source = parseTAF(raw, { issued: new Date(issued) });
  const groups = [source, ...source.trends];
  let previous: Forecast | undefined;
  for (const [i, forecast] of p.forecast.entries()) {
    const group = groups[i];
    if (forecast.type === WeatherChangeType.BECMG && previous) {
      const changed =
        group.visibility !== undefined ||
        group.clouds.length > 0 ||
        group.verticalVisibility !== undefined ||
        group.weatherConditions.length > 0;
      forecast.visibility = group.visibility ?? previous.visibility;
      forecast.clouds = group.clouds.length ? group.clouds : previous.clouds;
      forecast.verticalVisibility =
        group.verticalVisibility ??
        (group.clouds.length ? undefined : previous.verticalVisibility);
      forecast.weatherConditions = group.weatherConditions.length
        ? group.weatherConditions
        : previous.weatherConditions;
      forecast.cavok = group.cavok ?? (changed ? undefined : previous.cavok);
    }
    if (forecast.cavok) {
      forecast.visibility = { value: 10000, unit: DistanceUnit.Meters };
      forecast.clouds = [];
      forecast.verticalVisibility = undefined;
      forecast.weatherConditions = [];
    }
    if (
      !forecast.type ||
      forecast.type === WeatherChangeType.FM ||
      forecast.type === WeatherChangeType.BECMG
    )
      previous = forecast;
  }
  return p;
}
function supplemental(
  f: Forecast,
  base: Conditions,
  config: RiskConfig,
  kind = f.type as string,
): Scenario {
  const conditions = normalize(f, base);
  return {
    kind,
    probability: f.probability ?? null,
    conditions,
    arrival: assess(conditions, "arrival", config),
    departure: assess(conditions, "departure", config),
  };
}
export function forecastAt(
  taf: IForecastContainer,
  at: Date,
  config = defaultConfig,
): Omit<Period, "start" | "end" | "source"> {
  const composite = getCompositeForecastForDate(at, taf);
  let base = normalize(composite.prevailing);
  const scenarios: Scenario[] = [];
  if (
    composite.prevailing.type === WeatherChangeType.BECMG &&
    at < composite.prevailing.by
  ) {
    const bases = taf.forecast.filter(
      (f) =>
        !f.type ||
        f.type === WeatherChangeType.FM ||
        f.type === WeatherChangeType.BECMG,
    );
    const index = bases.indexOf(composite.prevailing);
    if (index > 0) {
      base = normalize(bases[index - 1]);
      scenarios.push(supplemental(composite.prevailing, base, config, "BECMG"));
    }
  }
  for (const f of composite.supplemental)
    scenarios.push(supplemental(f, base, config));
  return {
    conditions: base,
    arrival: assess(base, "arrival", config),
    departure: assess(base, "departure", config),
    scenarios,
  };
}
export function forecastPeriods(
  taf: IForecastContainer,
  now: Date,
  config = defaultConfig,
): Period[] {
  const start = Math.max(now.getTime(), taf.start.getTime());
  const end = Math.min(taf.end.getTime(), now.getTime() + 48 * 3600000);
  const boundaries = new Set<number>([start, end]);
  for (let t = Math.ceil(start / 3600000) * 3600000; t < end; t += 3600000)
    boundaries.add(t);
  for (const f of taf.forecast)
    for (const t of [
      f.start.getTime(),
      f.end.getTime(),
      ...(f.type === WeatherChangeType.BECMG ? [f.by.getTime()] : []),
    ])
      if (t > start && t < end) boundaries.add(t);
  const sorted = [...boundaries].sort((a, b) => a - b);
  return sorted
    .slice(0, -1)
    .filter((t) => t < end)
    .map((t, i) => ({
      start: new Date(t).toISOString(),
      end: new Date(sorted[i + 1]).toISOString(),
      source: "TAF",
      ...forecastAt(taf, new Date(t), configAt(config, t)),
    }));
}
