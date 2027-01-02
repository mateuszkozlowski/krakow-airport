import { inflateRawSync } from "node:zlib";
import { assess, configAt, qualifyForecastAssessment, type RiskConfig } from "./engine";
import type { Conditions, Period, Scenario } from "./model";

// DWD MOSMIX_L: hourly forecasts corrected against past observations from
// station 12566, which is the Kraków-Balice airport itself. Four runs a day.
// Licence: CC BY 4.0, "Source: Deutscher Wetterdienst".
export const mosmixUrl =
  "https://opendata.dwd.de/weather/local_forecasts/mos/MOSMIX_L/single_stations/12566/kml/MOSMIX_L_LATEST_12566.kmz";

const hour = 3600000;
const elements = [
  "TTT", "Td", "DD", "FF", "FX1", "ww", "wwM", "VV", "VV10", "N05", "Nl", "Neff", "RRS1c",
] as const;
type Element = (typeof elements)[number];
export type MosmixData = {
  issued: string;
  time: string[];
  values: Partial<Record<Element, (number | null)[]>>;
};

// The KMZ holds one deflated KML file, so a zip library is not needed.
export function unzipSingle(file: Uint8Array): string {
  const buffer = Buffer.from(file.buffer, file.byteOffset, file.byteLength);
  const end = buffer.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  if (end < 0) throw new Error("Invalid MOSMIX archive");
  const directory = buffer.readUInt32LE(end + 16);
  if (buffer.readUInt32LE(directory) !== 0x02014b50)
    throw new Error("Invalid MOSMIX archive");
  const method = buffer.readUInt16LE(directory + 10);
  const size = buffer.readUInt32LE(directory + 20);
  const local = buffer.readUInt32LE(directory + 42);
  const start =
    local + 30 + buffer.readUInt16LE(local + 26) + buffer.readUInt16LE(local + 28);
  const body = buffer.subarray(start, start + size);
  if (method === 0) return body.toString("latin1");
  if (method !== 8) throw new Error("Unsupported MOSMIX archive");
  return inflateRawSync(body, { maxOutputLength: 8_000_000 }).toString("latin1");
}

export function parseMosmix(kml: string): MosmixData {
  const issued = kml.match(/<dwd:IssueTime>([^<]+)</)?.[1] ?? "";
  const time = [...kml.matchAll(/<dwd:TimeStep>([^<]+)</g)].map((m) =>
    new Date(m[1]).toISOString(),
  );
  if (!Number.isFinite(Date.parse(issued)) || !time.length || !kml.includes("<kml:name>12566</kml:name>"))
    throw new Error("Invalid MOSMIX data");
  const values: MosmixData["values"] = {};
  for (const name of elements) {
    const text = kml.match(
      new RegExp(`elementName="${name}">\\s*<dwd:value>([^<]*)<`),
    )?.[1];
    if (text === undefined) continue;
    const list = text.trim().split(/\s+/).map((v) => {
      const n = v === "-" ? NaN : Number(v);
      return Number.isFinite(n) ? n : null;
    });
    if (list.length === time.length) values[name] = list;
  }
  if (!values.VV) throw new Error("MOSMIX without visibility");
  return { issued: new Date(issued).toISOString(), time, values };
}

export async function fetchMosmix(): Promise<MosmixData> {
  const response = await fetch(mosmixUrl, {
    cache: "no-store",
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) throw new Error("MOSMIX unavailable");
  const data = parseMosmix(unzipSingle(new Uint8Array(await response.arrayBuffer())));
  // Keep two days and a margin, not the full ten-day file, in the cache.
  const limit = Date.now() + 60 * hour;
  const size = data.time.filter((t) => Date.parse(t) <= limit).length;
  return {
    ...data,
    time: data.time.slice(0, size),
    values: Object.fromEntries(
      Object.entries(data.values).map(([k, v]) => [k, v.slice(0, size)]),
    ),
  };
}

// WMO present-weather codes used by MOSMIX. Fog (45, 49) is set separately,
// from the visibility and its probability.
function weatherCodes(code: number | null): string[] {
  if (code === null) return [];
  if (code === 95) return ["TS"];
  if (code === 66) return ["-FZRA"];
  if (code === 67) return ["FZRA"];
  if (code === 56) return ["-FZDZ"];
  if (code === 57) return ["FZDZ"];
  if (code === 68 || code === 69) return ["RASN"];
  if (code === 83 || code === 84) return ["SHRASN"];
  if (code === 75 || code === 86) return ["+SN"];
  if ([71, 73, 85].includes(code)) return ["SN"];
  if (code === 65 || code === 82) return ["+RA"];
  if ([61, 63, 80, 81].includes(code)) return ["RA"];
  if ([51, 53, 55].includes(code)) return ["DZ"];
  return [];
}

export const mosmixFogChance = 30;
export const mosmixLikely = 50;

export function mosmixPeriods(
  data: MosmixData,
  now: Date,
  baseConfig: RiskConfig,
): Period[] {
  if (now.getTime() - Date.parse(data.issued) > 18 * hour)
    throw new Error("Outdated MOSMIX run");
  const at = (name: Element, i: number, min: number, max: number) => {
    const v = data.values[name]?.[i];
    return v !== null && v !== undefined && v >= min && v <= max ? v : null;
  };
  const knots = (v: number | null) => (v === null ? null : Math.round(v * 1.94384));
  const hours = data.time.flatMap((time, i) => {
    const start = Date.parse(time);
    if (start + hour <= now.getTime() || start >= now.getTime() + 48 * hour) return [];
    return [{ start, i, chance: at("VV10", i, 0, 100) }];
  });
  // Several uncertain hours in a row are one event for a passenger. Show the
  // highest hourly chance for the whole run instead of a number that flickers.
  const possible = (h?: (typeof hours)[number]) =>
    h?.chance != null && h.chance >= mosmixFogChance && h.chance < mosmixLikely;
  const run = hours.map((h) => (possible(h) ? h.chance! : null));
  for (let a = 0; a < hours.length; a++) {
    if (run[a] === null) continue;
    let z = a;
    while (possible(hours[z + 1]) && hours[z + 1].start - hours[z].start === hour) z++;
    const top = Math.floor(Math.max(...hours.slice(a, z + 1).map((h) => h.chance!)) / 10) * 10;
    run.fill(top, a, z + 1);
    a = z;
  }
  return hours.map(({ start, i, chance }, k) => {
    const config = configAt(baseConfig, start);
    const kelvin = at("TTT", i, 190, 340);
    const dew = at("Td", i, 170, 340);
    const temperature = kelvin === null ? null : Math.round((kelvin - 273.15) * 10) / 10;
    const fogCode = temperature !== null && temperature < 0 ? "FZFG" : "FG";
    const forecastVisibility = at("VV", i, 0, 100000);
    const likely = chance !== null ? chance >= mosmixLikely
      : forecastVisibility !== null && forecastVisibility < 1000;
    // The single visibility value and the chance come from separate equations.
    // Follow the chance, so the two never contradict each other on the page.
    const visibility = forecastVisibility === null ? null
      : likely ? Math.min(999, forecastVisibility)
      : Math.max(1000, forecastVisibility);
    // Rain does not add to the difficulty of fog, but it would split one foggy
    // spell into several sentences.
    const weather = weatherCodes(at("ww", i, 0, 99)).filter(
      (w) => !likely || !["RA", "DZ"].includes(w),
    );
    if (likely) weather.push(fogCode);
    else if (visibility !== null && visibility < 5000 && !weather.length) weather.push("BR");
    const lowCover = at("N05", i, 0, 100);
    const speed = knots(at("FF", i, 0, 80));
    const conditions: Conditions = {
      visibility: visibility === null ? null : Math.round(visibility / (visibility < 1000 ? 1 : 100)) * (visibility < 1000 ? 1 : 100),
      // At least half the sky covered below 500 ft. The base itself is not
      // given, so use the upper limit: the mildest reading of that forecast.
      ceiling: lowCover !== null && lowCover >= 50 ? 500 : null,
      cloudCover: at("Neff", i, 0, 100),
      rvr: [],
      cavok: false,
      temperature,
      dewpoint: dew === null ? null : Math.round((dew - 273.15) * 10) / 10,
      // RRS1c is water equivalent for the hour ENDING at its valid time,
      // not snow depth. Associate the next hourly value with [start,start+1h).
      // Do not guess missing or non-consecutive hours, or convert mm to cm.
      snowfallCm: null,
      solidPrecipitation:
        Date.parse(data.time[i + 1] ?? "") === start + hour && at("RRS1c", i + 1, 0, 100) !== null
          ? { from: new Date(start).toISOString(), to: new Date(start + hour).toISOString(), waterMm: at("RRS1c", i + 1, 0, 100)! }
          : null,
      weather,
      wind: speed === null ? null : {
        direction: at("DD", i, 0, 360),
        speed,
        gust: knots(at("FX1", i, 0, 100)),
        variable: false,
      },
    };
    const scenarios: Scenario[] = [];
    if (run[k] !== null) {
      const c: Conditions = {
        ...conditions,
        visibility: 999,
        // The chance is about fog only, not about the rain or snow of that hour.
        weather: [fogCode],
        snowfallCm: null,
        solidPrecipitation: null,
      };
      scenarios.push({
        kind: "PROB",
        probability: run[k],
        conditions: c,
        arrival: assess(c, "arrival", config),
        departure: assess(c, "departure", config),
      });
    }
    return {
      start: new Date(Math.max(start, now.getTime())).toISOString(),
      end: new Date(Math.min(start + hour, now.getTime() + 48 * hour)).toISOString(),
      source: "model" as const,
      conditions,
      arrival: qualifyForecastAssessment(
        assess(conditions, "arrival", config), conditions, "arrival", "model",
      ),
      departure: assess(conditions, "departure", config),
      scenarios,
    };
  });
}
