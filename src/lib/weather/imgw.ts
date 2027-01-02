import { warsawToUtc } from "./time";
import type { Locale, Snapshot } from "./model";

// Official IMGW-PIB weather warnings for the Kraków district (TERYT 1206),
// where the airport lies. They describe the area, not flights.
const url = "https://danepubliczne.imgw.pl/api/data/warningsmeteo";
const district = "1206";

export type WeatherWarning = {
  event: string;
  degree: 1 | 2 | 3;
  from: string;
  to: string;
  /** The warning in full, exactly as IMGW-PIB wrote it. */
  text?: string;
};
type RawWarning = {
  nazwa_zdarzenia?: unknown;
  stopien?: unknown;
  obowiazuje_od?: unknown;
  obowiazuje_do?: unknown;
  teryt?: unknown;
  tresc?: unknown;
};

// Only events that can affect a flight or the way to the airport. Frost, heat
// or thaw warnings would be noise here.
const relevant = /burz|wiatr|śnie|marzn|oblodz|mgł|deszcz|zawiej|zamie/i;

export function parseWarnings(data: unknown): WeatherWarning[] {
  if (!Array.isArray(data)) return [];
  const seen = new Set<string>();
  return (data as RawWarning[]).flatMap((w) => {
    try {
      const degree = Number(w.stopien);
      if (
        !Array.isArray(w.teryt) || !w.teryt.map(String).includes(district) ||
        typeof w.nazwa_zdarzenia !== "string" || !relevant.test(w.nazwa_zdarzenia) ||
        (degree !== 1 && degree !== 2 && degree !== 3)
      ) return [];
      const local = (v: unknown) => warsawToUtc(String(v).slice(0, 16).replace(" ", "T"));
      const warning: WeatherWarning = {
        event: w.nazwa_zdarzenia.trim().slice(0, 80),
        degree,
        from: local(w.obowiazuje_od),
        to: local(w.obowiazuje_do),
      };
      if (typeof w.tresc === "string" && w.tresc.trim()) warning.text = w.tresc.trim();
      const key = JSON.stringify(warning);
      if (seen.has(key) || Date.parse(warning.to) <= Date.parse(warning.from)) return [];
      seen.add(key);
      return [warning];
    } catch {
      return [];
    }
  });
}

export async function fetchWarnings(): Promise<WeatherWarning[]> {
  const response = await fetch(url, {
    cache: "no-store",
    signal: AbortSignal.timeout(6000),
  });
  if (!response.ok) throw new Error("IMGW unavailable");
  // With no warnings in force the service may answer with a message object.
  return parseWarnings(await response.json());
}

const english: [RegExp, string][] = [
  [/burz.*grad/i, "thunderstorms with hail"],
  [/deszcz.*burz/i, "heavy rain with thunderstorms"],
  [/burz/i, "thunderstorms"],
  [/szad/i, "freezing fog"],
  [/mgł/i, "dense fog"],
  [/zawiej|zamie/i, "blowing snow"],
  [/marzn/i, "freezing rain"],
  [/oblodz/i, "icy surfaces"],
  [/intensywn.*śnie/i, "heavy snow"],
  [/śnie/i, "snowfall"],
  [/deszcz/i, "heavy rain"],
  [/wiatr/i, "strong wind"],
];

/** Warnings of the next 48 hours, the most serious first, with names in the language of the reader. */
export function warningsFor(
  snapshot: Pick<Snapshot, "warnings">,
  locale: Locale,
  now: number,
): (WeatherWarning & { text: string })[] {
  return (snapshot.warnings ?? [])
    .filter((w) => Date.parse(w.to) > now && Date.parse(w.from) < now + 48 * 3600000)
    .sort((a, b) => b.degree - a.degree || Date.parse(a.from) - Date.parse(b.from))
    .map((w) => {
      const name = locale === "pl" ? w.event : (english.find(([re]) => re.test(w.event))?.[1] ?? "severe weather");
      return { ...w, event: name[0].toLocaleUpperCase(locale) + name.slice(1), text: w.text ?? "" };
    });
}

const threats: [RegExp, string, string][] = [
  [/burz.*grad/i, "burzami z gradem", "thunderstorms with hail"],
  [/burz/i, "burzami", "thunderstorms"],
  [/szad/i, "marznącą mgłą", "freezing fog"],
  [/mgł/i, "gęstą mgłą", "dense fog"],
  [/zawiej|zamie/i, "zamiecią śnieżną", "blowing snow"],
  [/marzn/i, "marznącym deszczem", "freezing rain"],
  [/oblodz/i, "oblodzeniem", "icy surfaces"],
  [/intensywn.*śnie/i, "intensywnym śniegiem", "heavy snow"],
  [/śnie/i, "opadami śniegu", "snowfall"],
  [/deszcz/i, "ulewami", "heavy rain"],
  [/wiatr/i, "silnym wiatrem", "strong wind"],
];

/**
 * Headline for an hour covered by a level 2 or 3 warning. A warning covers the
 * whole district, often for many hours, so it never changes the level. It only
 * replaces a headline that would otherwise promise good conditions.
 */
export function warningHeadline(
  snapshot: Pick<Snapshot, "warnings">,
  locale: Locale,
  from: number,
  to: number,
): string | null {
  const warning = (snapshot.warnings ?? [])
    .filter((w) => w.degree >= 2 && Date.parse(w.from) < to && Date.parse(w.to) > from)
    .sort((a, b) => b.degree - a.degree)[0];
  const threat = warning && threats.find(([re]) => re.test(warning.event));
  if (!threat) return null;
  return locale === "pl"
    ? `IMGW ostrzega przed ${threat[1]}`
    : `Polish weather service warns of ${threat[2]}`;
}
