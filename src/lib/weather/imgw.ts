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
};
type RawWarning = {
  nazwa_zdarzenia?: unknown;
  stopien?: unknown;
  obowiazuje_od?: unknown;
  obowiazuje_do?: unknown;
  teryt?: unknown;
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

/** The most serious warning in the next 48 hours. */
export function currentWarning(
  snapshot: Pick<Snapshot, "warnings">,
  now: number,
): WeatherWarning | null {
  return (snapshot.warnings ?? [])
    .filter((w) => Date.parse(w.to) > now && Date.parse(w.from) < now + 48 * 3600000)
    .sort((a, b) => b.degree - a.degree || Date.parse(a.from) - Date.parse(b.from))[0] ?? null;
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

/** The most serious warning in the next 48 hours, as one line of text. */
export function warningLine(
  snapshot: Pick<Snapshot, "warnings">,
  locale: Locale,
  now: number,
): string | null {
  const current = currentWarning(snapshot, now);
  if (!current) return null;
  const pl = locale === "pl";
  const date = (ms: number) =>
    new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Warsaw" }).format(new Date(ms));
  const hour = (ms: number) =>
    new Intl.DateTimeFormat(pl ? "pl-PL" : "en-GB", {
      timeZone: "Europe/Warsaw", hour: "numeric", minute: "2-digit",
    }).format(new Date(ms));
  const day = (ms: number) => {
    if (date(ms) === date(now)) return pl ? "dziś" : "today";
    if (date(ms) === date(now + 24 * 3600000)) return pl ? "jutro" : "tomorrow";
    return new Intl.DateTimeFormat(pl ? "pl-PL" : "en-GB", {
      timeZone: "Europe/Warsaw", day: "numeric", month: "short",
    }).format(new Date(ms));
  };
  const from = Date.parse(current.from), to = Date.parse(current.to);
  const same = date(from) === date(to);
  const event = pl
    ? current.event.toLocaleLowerCase("pl")
    : (english.find(([re]) => re.test(current.event))?.[1] ?? "severe weather");
  const end = (reference: number) =>
    date(to) === date(reference) ? hour(to) : `${hour(to)} ${day(to)}`;
  const period = from <= now
    ? `${pl ? "do" : "until"} ${end(now)}`
    : pl
      ? `${day(from)} od ${hour(from)} do ${same ? hour(to) : end(from)}`
      : `${day(from)} from ${hour(from)} to ${same ? hour(to) : end(from)}`;
  return pl
    ? `Ostrzeżenie IMGW ${current.degree}. stopnia: ${event}, ${period}`
    : `IMGW level ${current.degree} warning: ${event}, ${period}`;
}
