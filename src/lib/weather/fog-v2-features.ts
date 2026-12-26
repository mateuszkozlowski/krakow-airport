// Inputs of fog model v2 beyond researchFeatures(). The same formulas were used
// for training (scripts/fog-v2/ext.mjs); do not edit without retraining.
const hour = 3600000;
// Keep this order of operations: a rounding change can cross a tree threshold.
const radians = (degrees: number) => (degrees * Math.PI) / 180;
const latitude = radians(50.078);
const longitude = 19.785;

export interface NearReport {
  station: string;
  at: string;
  visibility: number | null;
  temperature: number | null;
  dewpoint: number | null;
}
/** Hourly IMGW SYNOP: °C, %, m/s, hPa at sea level. */
export interface SynopReport {
  station: string;
  at: string;
  temperature: number | null;
  humidity: number | null;
  wind: number | null;
  pressure: number | null;
}
export const nearStations = ["EPKT", "EPRZ", "LKMT", "LZTT"] as const;
export const hillStations = {
  Bielsko: "12600",
  NowySacz: "12660",
  Tarnow: "12575",
  Katowice: "12560",
} as const;
export const krakowSynop = "12566";
export const kasprowySynop = "12650";

/** NOAA solar approximation, flat horizon. */
function sun(at: number) {
  const date = new Date(at);
  const year = date.getUTCFullYear();
  const h =
    date.getUTCHours() + date.getUTCMinutes() / 60 + date.getUTCSeconds() / 3600;
  const day = Math.floor((at - Date.UTC(year, 0, 1)) / 86400000);
  const leap = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
  const g = ((2 * Math.PI) / (leap ? 366 : 365)) * (day + (h - 12) / 24);
  const { cos, sin } = Math;
  const equation =
    229.18 *
    (0.000075 +
      0.001868 * cos(g) -
      0.032077 * sin(g) -
      0.014615 * cos(2 * g) -
      0.040849 * sin(2 * g));
  const declination =
    0.006918 -
    0.399912 * cos(g) +
    0.070257 * sin(g) -
    0.006758 * cos(2 * g) +
    0.000907 * sin(2 * g) -
    0.002697 * cos(3 * g) +
    0.00148 * sin(3 * g);
  const solarHour =
    (((h * 60 + equation + 4 * longitude) % 1440) + 1440) % 1440 / 60;
  const angle = radians(15 * solarHour - 180);
  const sine =
    sin(latitude) * sin(declination) +
    cos(latitude) * cos(declination) * cos(angle);
  const elevation = (Math.asin(Math.max(-1, Math.min(1, sine))) * 180) / Math.PI;
  const half =
    (Math.acos(
      (sin(radians(-0.833)) - sin(latitude) * sin(declination)) /
        (cos(latitude) * cos(declination)),
    ) *
      180) /
    Math.PI /
    15;
  const night = elevation < -0.833;
  const wrap = (v: number) => ((v % 24) + 24) % 24;
  return {
    elevation,
    night,
    daylight: 2 * half,
    sinceSunset: night ? wrap(solarHour - 12 - half) : 0,
    untilSunrise: night ? wrap(12 - half - solarHour) : 0,
  };
}
export function solarFeatures(at: number, leadHours: number) {
  const moments = Array.from({ length: 7 }, (_, i) =>
    sun(at + (leadHours * hour * i) / 6),
  );
  const now = moments[0];
  const target = moments[6];
  return {
    solarElevation: now.elevation,
    targetSolarElevation: target.elevation,
    solarElevationChangePerHour: (target.elevation - now.elevation) / leadHours,
    nightShareToTarget:
      moments.reduce(
        (sum, m, i) => sum + (m.night ? (i === 0 || i === 6 ? 0.5 : 1) : 0),
        0,
      ) / 6,
    hoursSinceSunset: now.sinceSunset,
    hoursUntilSunrise: now.untilSunrise,
    daylightHours: now.daylight,
    targetDaylight: target.night ? 0 : 1,
  };
}
/** Magnus formula, °C. */
export function dewpoint(temperature: number, humidity: number) {
  const g =
    Math.log(Math.max(humidity, 1) / 100) +
    (17.625 * temperature) / (243.04 + temperature);
  return (243.04 * g) / (17.625 - g);
}
type Complete = SynopReport & { temperature: number; humidity: number };
const complete = (o: SynopReport | null | undefined): o is Complete =>
  !!o && o.temperature !== null && o.humidity !== null;

/** Newest neighbour METAR known at the EPKK report time, at most 75 min old. */
export function selectNear(reports: NearReport[], at: number) {
  return Object.fromEntries(
    nearStations.map((station) => {
      const latest = reports
        .filter((r) => r.station === station && Date.parse(r.at) <= at)
        .sort((a, b) => Date.parse(b.at) - Date.parse(a.at))[0];
      return [
        station,
        latest && at - Date.parse(latest.at) <= 75 * 60000 ? latest : null,
      ];
    }),
  ) as Record<string, NearReport | null>;
}
/** SYNOP at least 30 min and at most 2.5 h older than the EPKK report. */
export function selectSynop(reports: SynopReport[], station: string, at: number) {
  return (
    reports
      .filter((r) => {
        const age = at - Date.parse(r.at);
        return r.station === station && age >= 30 * 60000 && age <= 2.5 * hour;
      })
      .sort((a, b) => Date.parse(b.at) - Date.parse(a.at))[0] ?? null
  );
}
export function extraFeatures(
  base: Record<string, number>,
  at: number,
  leadHours: number,
  nearReports: NearReport[],
  synopReports: SynopReport[],
): { features: Record<string, number>; missing: string[] } {
  const f: Record<string, number> = { ...solarFeatures(at, leadHours) };
  const missing: string[] = [];
  const visibilityLog = (v: number) => Math.log1p(Math.min(v, 10000));
  const near = selectNear(nearReports, at);
  let known = 0;
  let low = 0;
  for (const station of nearStations) {
    const o = near[station];
    const usable =
      !!o &&
      o.visibility !== null &&
      o.temperature !== null &&
      o.dewpoint !== null;
    if (!usable) missing.push(station);
    f[`${station}_missing`] = usable ? 0 : 1;
    f[`${station}_visibilityLog`] = visibilityLog(
      usable ? o.visibility! : 10000,
    );
    f[`${station}_low`] = usable && o.visibility! < 1000 ? 1 : 0;
    f[`${station}_spread`] = usable
      ? Math.min(o.temperature! - o.dewpoint!, 15)
      : 4;
    f[`${station}_temperatureDifference`] = usable
      ? o.temperature! - base.temperature
      : 0;
    if (usable) {
      known++;
      low += o.visibility! < 1000 ? 1 : 0;
    }
  }
  f.nearLowShare = known ? low / known : 0;

  const now = selectSynop(synopReports, krakowSynop, at);
  const before = now
    ? synopReports.find(
        (r) =>
          r.station === krakowSynop &&
          Date.parse(r.at) === Date.parse(now.at) - 3 * hour,
      )
    : null;
  const hasNow = complete(now);
  if (!hasNow) missing.push(krakowSynop);
  const spread = hasNow
    ? now.temperature - dewpoint(now.temperature, now.humidity)
    : base.spread;
  f.imgwMissing = hasNow ? 0 : 1;
  f.imgwSpread = Math.min(spread, 15);
  f.imgwNearSaturation = Math.max(0, 1 - spread);
  f.imgwNearSaturation2 = Math.max(0, 2.5 - spread);
  const trend = hasNow && complete(before);
  if (!trend) missing.push(`${krakowSynop}:-3h`);
  f.imgwTemperatureChange3h = trend ? now.temperature - before.temperature : 0;
  f.imgwDewpointChange3h = trend
    ? dewpoint(now.temperature, now.humidity) -
      dewpoint(before.temperature, before.humidity)
    : 0;
  f.imgwTrendMissing = trend ? 0 : 1;
  const pressure =
    !!now && !!before && now.pressure !== null && before.pressure !== null;
  if (!pressure) missing.push("pressure");
  f.imgwPressureChange3h = pressure ? now.pressure! - before.pressure! : 0;
  f.imgwPressure = now && now.pressure !== null ? now.pressure - 1015 : 2;
  f.imgwPressureMissing = pressure ? 0 : 1;
  const calm = Math.max(0, 1 - base.wind / 6);
  const moist = Math.exp(-Math.max(0, spread) / 2);
  const airport = hasNow ? now.temperature : base.temperature;
  f.imgwCalmMoist = calm * moist;

  const peak = selectSynop(synopReports, kasprowySynop, at);
  const hasPeak = complete(peak);
  if (!hasPeak) missing.push(kasprowySynop);
  const inversion = hasPeak ? peak.temperature - airport : -9;
  f.kasprowyMissing = hasPeak ? 0 : 1;
  f.kasprowyInversion = inversion;
  f.kasprowyInversionPositive = Math.max(0, inversion + 4);
  f.kasprowySpread = hasPeak
    ? Math.min(peak.temperature - dewpoint(peak.temperature, peak.humidity), 30)
    : 4;
  f.kasprowyWind = peak && peak.wind !== null ? peak.wind : 8;
  f.kasprowyInversionCalmMoist = Math.max(0, inversion + 8) * calm * moist;

  let sum = 0;
  let count = 0;
  let spreads = 0;
  for (const [name, station] of Object.entries(hillStations)) {
    const o = selectSynop(synopReports, station, at);
    const usable = complete(o);
    if (!usable) missing.push(station);
    f[`${name}_missing`] = usable ? 0 : 1;
    f[`${name}_temperatureDifference`] = usable ? o.temperature - airport : 0;
    f[`${name}_spread`] = usable
      ? Math.min(o.temperature - dewpoint(o.temperature, o.humidity), 15)
      : 4;
    f[`${name}_wind`] = o && o.wind !== null ? o.wind : 2;
    spreads += f[`${name}_spread`];
    if (usable) {
      sum += o.temperature - airport;
      count++;
    }
  }
  f.coldPool = count ? Math.max(0, sum / count) : 0;
  f.coldPoolCalmMoist = f.coldPool * calm * moist;
  f.stationSpread = spreads / 4;
  return { features: f, missing };
}
