import "server-only";
import {
  hillStations,
  kasprowySynop,
  krakowSynop,
  nearStations,
  type NearReport,
  type SynopReport,
} from "./fog-v2-features";

const synopUrl = "https://danepubliczne.imgw.pl/api/data/synop";
const localUrl = "https://danepubliczne.imgw.pl/api/data/meteo";
const nearUrl = `https://aviationweather.gov/api/data/metar?ids=${nearStations.join(",")}&format=json&hours=2`;
const synopIds = new Set<string>([
  krakowSynop,
  kasprowySynop,
  ...Object.values(hillStations),
]);
/** Stations around the airport, saved for a later model. Not used by v2. */
export const localStations: Record<string, { name: string; elevation: number }> = {
  "350190566": { name: "Kraków-Balice", elevation: 236 },
  "250190470": { name: "Kraków-Wola Justowska", elevation: 204 },
  "249190030": { name: "Libertów", elevation: 318 },
  "249201010": { name: "Siercza", elevation: 336 },
};
export interface LocalReading {
  value: number;
  at: string;
}
export interface LocalReport {
  station: string;
  temperature: LocalReading | null;
  groundTemperature: LocalReading | null;
  humidity: LocalReading | null;
  wind: LocalReading | null;
  windDirection: LocalReading | null;
  rain10m: LocalReading | null;
}
export interface FogInputs {
  recordedAt: string;
  near: NearReport[];
  synop: SynopReport[];
  local: LocalReport[];
  failed: string[];
}
type Row = Record<string, unknown>;
const hour = 3600000;

function numeric(value: unknown, min: number, max: number): number | null {
  if (value === null || value === undefined || value === "") return null;
  const n = Number(value);
  return Number.isFinite(n) && n >= min && n <= max ? n : null;
}
/** IMGW returns UTC as "2026-12-26 13:10:00" without a zone. */
function utc(value: unknown): number {
  return typeof value === "string" &&
    /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(value)
    ? Date.parse(value.replace(" ", "T") + "Z")
    : NaN;
}
const recent = (at: number, now: number, hours: number) =>
  Number.isFinite(at) && at <= now + 5 * 60000 && now - at <= hours * hour;

export function parseNear(rows: unknown, now: number): NearReport[] {
  if (!Array.isArray(rows)) throw new Error("Invalid METAR response");
  return (rows as Row[]).flatMap((row) => {
    const raw = typeof row.rawOb === "string" ? row.rawOb : "";
    const at = Number(row.obsTime) * 1000;
    const station = String(row.icaoId);
    if (
      !(nearStations as readonly string[]).includes(station) ||
      !raw.includes(station) ||
      !recent(at, now, 4)
    )
      return [];
    const main = raw.split(/\s(?:NOSIG|TEMPO|BECMG|RMK)\b/)[0];
    const temperature = main.match(/\s(M?\d{2})\/(M?\d{2})(?=\s|$)/);
    const visibility = main.match(/\s(\d{4})(?:NDV)?(?=\s|$)/);
    const degrees = (s: string) => Number(s.replace("M", "-"));
    return [
      {
        station,
        at: new Date(at).toISOString(),
        visibility: /\bCAVOK\b/.test(main)
          ? 10000
          : visibility
            ? Number(visibility[1])
            : null,
        temperature: temperature ? degrees(temperature[1]) : null,
        dewpoint: temperature ? degrees(temperature[2]) : null,
      },
    ];
  });
}
export function parseSynop(rows: unknown, now: number): SynopReport[] {
  if (!Array.isArray(rows)) throw new Error("Invalid SYNOP response");
  return (rows as Row[]).flatMap((row) => {
    const station = String(row.id_stacji);
    const time = String(row.godzina_pomiaru).padStart(2, "0");
    const at = utc(`${row.data_pomiaru} ${time}:00:00`);
    if (!synopIds.has(station) || !recent(at, now, 6)) return [];
    return [
      {
        station,
        at: new Date(at).toISOString(),
        temperature: numeric(row.temperatura, -45, 45),
        humidity: numeric(row.wilgotnosc_wzgledna, 1, 100),
        wind: numeric(row.predkosc_wiatru, 0, 90),
        pressure: numeric(row.cisnienie, 930, 1070),
      },
    ];
  });
}
export function parseLocal(rows: unknown, now: number): LocalReport[] {
  if (!Array.isArray(rows)) throw new Error("Invalid station response");
  return (rows as Row[]).flatMap((row) => {
    const station = String(row.kod_stacji);
    if (!Object.hasOwn(localStations, station)) return [];
    // Every value has its own time; one row can mix readings 30 min apart.
    const read = (name: string, min: number, max: number) => {
      const value = numeric(row[name], min, max);
      const at = utc(row[`${name}_data`]);
      return value === null || !recent(at, now, 3)
        ? null
        : { value, at: new Date(at).toISOString() };
    };
    return [
      {
        station,
        temperature: read("temperatura_powietrza", -45, 45),
        groundTemperature: read("temperatura_gruntu", -50, 70),
        humidity: read("wilgotnosc_wzgledna", 1, 100),
        wind: read("wiatr_srednia_predkosc", 0, 90),
        windDirection: read("wiatr_kierunek", 0, 360),
        rain10m: read("opad_10min", 0, 100),
      },
    ];
  });
}
async function json(url: string): Promise<unknown> {
  const response = await fetch(url, {
    cache: "no-store",
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) throw new Error("Fog input provider unavailable");
  return response.json();
}
/** One failing provider leaves the others usable. */
export async function fetchFogInputs(): Promise<FogInputs> {
  const [near, synop, local] = await Promise.allSettled([
    json(nearUrl).then((rows) => parseNear(rows, Date.now())),
    json(synopUrl).then((rows) => parseSynop(rows, Date.now())),
    json(localUrl).then((rows) => parseLocal(rows, Date.now())),
  ]);
  const failed = [
    near.status === "rejected" || !near.value.length ? "near" : null,
    synop.status === "rejected" || !synop.value.length ? "synop" : null,
    local.status === "rejected" || !local.value.length ? "local" : null,
  ].filter((s) => s !== null);
  return {
    recordedAt: new Date().toISOString(),
    near: near.status === "fulfilled" ? near.value : [],
    synop: synop.status === "fulfilled" ? synop.value : [],
    local: local.status === "fulfilled" ? local.value : [],
    failed,
  };
}
