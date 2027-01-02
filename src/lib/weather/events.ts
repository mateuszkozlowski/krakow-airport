import { assess, configAt, crosswind, defaultConfig } from "./engine";
import type { PassengerOutlook } from "./presentation";
import type { Conditions, Level, Locale, Operation, Scenario } from "./model";

// What is coming, as separate spells of weather: when, what and how likely.
// Every level comes from assess(), so a row can never disagree with the timeline.
export type Kind = "wind" | "fog" | "storm" | "snow" | "ice" | "rain";
export interface WeatherEvent {
  /** First hour on the 48-hour timeline; -1 when it starts after it. */
  i: number;
  start: number;
  end: number;
  /** The first hour with the highest level. */
  peak: number;
  level: Level;
  kind: Kind | null;
  /** Short name for a row, and the same after "a chance of". */
  name: string;
  of: string;
  percent: number | null;
  /** The highest of hourly chances, not one chance for the whole spell. */
  percentIsMax: boolean;
  /** Sentence for app 1.5, which shows it as it is. */
  text: string;
}
export interface EventHour {
  at: number;
  source: "TAF" | "model" | null;
  outlook: PassengerOutlook;
  conditions: Conditions | null;
  scenarios: Scenario[];
}
export type DayChances = { from: number; hours: ([fog: number, storm: number, snow: number] | null)[] };

const hour = 3600000;

type Name = [pl: string, plOf: string, en: string, enOf: string];
const names = {
  fog: ["Mgła", "mgłę", "Fog", "fog"],
  denseFog: ["Gęsta mgła", "gęstą mgłę", "Dense fog", "dense fog"],
  freezingFog: ["Marznąca mgła", "marznącą mgłę", "Freezing fog", "freezing fog"],
  patches: ["Płaty mgły", "płaty mgły", "Patches of fog", "patches of fog"],
  mist: ["Zamglenie", "zamglenie", "Mist", "mist"],
  haze: ["Słaba widzialność", "słabą widzialność", "Poor visibility", "poor visibility"],
  cloud: ["Niskie chmury", "niskie chmury", "Low cloud", "low cloud"],
  storm: ["Burza", "burzę", "Thunderstorm", "a thunderstorm"],
  hail: ["Grad", "grad", "Hail", "hail"],
  funnel: ["Trąba powietrzna", "trąbę powietrzną", "Funnel cloud", "a funnel cloud"],
  gusts: ["Porywy wiatru", "porywy wiatru", "Wind gusts", "wind gusts"],
  wind: ["Silny wiatr", "silny wiatr", "Strong wind", "strong wind"],
  squall: ["Szkwał", "szkwał", "Squall", "a squall"],
  shear: ["Nagłe zmiany wiatru", "nagłe zmiany wiatru", "Sudden wind changes", "sudden wind changes"],
  snow: ["Śnieg", "śnieg", "Snow", "snow"],
  ice: ["Oblodzenie", "oblodzenie", "Ice", "ice"],
  deicing: ["Odladzanie samolotów", "odladzanie samolotów", "Aircraft de-icing", "aircraft de-icing"],
  rain: ["Ulewa", "ulewę", "Heavy rain", "heavy rain"],
  ash: ["Pył wulkaniczny", "pył wulkaniczny", "Volcanic ash", "volcanic ash"],
  dust: ["Burza pyłowa", "burzę pyłową", "Dust storm", "a dust storm"],
} satisfies Record<string, Name>;

type Hazard = { key: string; kind: Kind | null; level: Level; name: keyof typeof names };
const blank: Conditions = {
  visibility: 9999, ceiling: null, wind: null, weather: [], temperature: null, dewpoint: null, rvr: [], cavok: false,
};

/** Each hazard in one set of conditions, with the level it would have alone. */
export function hazards(c: Conditions, operation: Operation, at: number): Hazard[] {
  const config = configAt(defaultConfig, at);
  const alone = (part: Partial<Conditions>) => assess({ ...blank, ...part }, operation, config).level ?? 1;
  const codes = c.weather.filter((code) => !code.startsWith("RE"));
  const here = codes.filter((code) => !code.startsWith("VC"));
  const only = (re: RegExp) => codes.filter((code) => re.test(code));
  const out: Hazard[] = [];
  const put = (key: string, kind: Kind | null, level: Level, name: keyof typeof names) => {
    if (level >= 2) out.push({ key, kind, level, name });
  };

  const sight = alone({ visibility: c.visibility, rvr: c.rvr, cavok: c.cavok });
  const sky = alone({ ceiling: c.ceiling });
  const foggy = here.some((code) => code.endsWith("FG"));
  // Fog hides the cloud base too. One of the two is enough, the worse one.
  if (foggy ? true : sight >= sky)
    put(foggy ? "fog" : "sight", foggy ? "fog" : null, sight,
      foggy
        ? here.includes("FZFG") ? "freezingFog" : !here.includes("FG") ? "patches" : c.visibility !== null && c.visibility < 550 ? "denseFog" : "fog"
        : here.includes("BR") ? "mist" : "haze");
  if (sky > sight) put("cloud", null, sky, "cloud");

  const storm = only(/TS|FC|GR/);
  put("storm", "storm", alone({ weather: storm }), storm.some((x) => x.includes("TS")) ? "storm" : storm.some((x) => x.includes("FC")) ? "funnel" : "hail");

  const slippery = here.some((code) => /SN|SG|PL|GS|FZ(?:RA|DZ|UP)/.test(code));
  const blow = alone({ wind: c.wind, windShear: c.windShear, weather: only(/SQ/) });
  const gusty = c.wind?.gust != null && c.wind.gust - c.wind.speed >= 10;
  put("wind", "wind", Math.max(blow, slippery && (crosswind(c, config.runwayTrue) ?? 0) >= 25 ? 3 : 1) as Level,
    here.some((code) => code.includes("SQ")) ? "squall" : c.windShear && alone({ wind: c.wind }) < 3 ? "shear" : gusty ? "gusts" : "wind");

  put("snow", "snow", alone({ weather: only(/SN|SG|PL|GS/), snowfallCm: c.snowfallCm, temperature: only(/SN|SG|PL|GS/).length ? c.temperature : null }), "snow");
  put("ice", "ice", alone({ weather: only(/FZ(?:RA|DZ|UP)/) }), "ice");
  put("rain", "rain", alone({ weather: only(/\+.*RA/).map((code) => code.replace("TS", "")) }), "rain");
  put("ash", null, alone({ weather: only(/VA/) }), "ash");
  put("dust", null, alone({ weather: only(/^\+?(?:DS|SS)$/) }), "dust");
  // De-icing goes with snow or freezing fog, which already say more.
  if (!out.length) put("ice", "ice", alone({ weather: here, temperature: c.temperature, dewpoint: c.dewpoint }), "deicing");
  return out;
}

type Cell = Hazard & { expected: number; percent: number | null; max: boolean };

/** The same hazards for one hour of the timeline, with what is only possible kept apart. */
export function hourHazards(h: EventHour, operation: Operation): Cell[] {
  const limit = h.outlook.level;
  if (!h.conditions || limit === null || limit < 2) return [];
  const cells = new Map<string, Cell>();
  const parts = [
    { c: h.conditions, p: null as number | null, brief: false },
    ...h.scenarios.map((s) => ({ c: s.conditions, p: s.probability, brief: s.kind === "TEMPO" })),
  ];
  for (const { c, p, brief } of parts)
    for (const x of hazards(c, operation, h.at)) {
      const level = Math.min(x.level, limit) as Level;
      // A short spell delays flights rather than stopping them, as in the headline.
      const expected = p !== null ? 1 : brief ? Math.min(level, 3) : level;
      const old = cells.get(x.key);
      if (!old) cells.set(x.key, { ...x, level, expected, percent: p, max: h.source !== "TAF" });
      else {
        if (level > old.level) Object.assign(old, { level, name: x.name, percent: p });
        else if (level === old.level && p !== null && old.percent !== null) old.percent = Math.max(old.percent, p);
        else if (level === old.level && p === null) old.percent = null;
        old.expected = Math.max(old.expected, expected);
      }
    }
  const rank = ["storm", "ice", "fog", "cloud", "sight", "snow", "wind"];
  const place = (key: string) => (rank.indexOf(key) + rank.length + 1) % (rank.length + 1);
  return [...cells.values()].sort((a, b) => b.level - a.level || place(a.key) - place(b.key));
}

// Visibility below 1 km, a thunderstorm and snow: what the ten-day chances describe.
const dayKinds: { key: string; kind: Kind; name: keyof typeof names; c: Conditions }[] = [
  { key: "fog", kind: "fog", name: "fog", c: { ...blank, visibility: 900, weather: ["FG"] } },
  { key: "storm", kind: "storm", name: "storm", c: { ...blank, weather: ["TS"] } },
  { key: "snow", kind: "snow", name: "snow", c: { ...blank, weather: ["SN"] } },
];

export function weatherEvents(
  hours: EventHour[],
  operation: Operation,
  locale: Locale,
  now: number,
  days: DayChances | null = null,
): WeatherEvent[] {
  type Open = Omit<WeatherEvent, "text" | "name" | "of"> & { key: string; expected: number; name: keyof typeof names };
  const all: Open[] = [];
  // Hours join by the hour, never by the date. A break of up to an hour does not split a spell.
  const add = (x: Cell, i: number, at: number, until: number) => {
    const g = all.findLast((e) => e.key === x.key);
    if (!g || at - g.end > hour) {
      all.push({ i, start: at, end: until, peak: at, key: x.key, kind: x.kind, level: x.level, expected: x.expected, name: x.name, percent: x.percent, percentIsMax: x.max && x.percent !== null });
      return;
    }
    g.end = until;
    if (x.level > g.level) Object.assign(g, { level: x.level, peak: at, name: x.name, percent: x.percent, percentIsMax: x.max && x.percent !== null, expected: x.expected });
    else if (x.level === g.level) {
      g.expected = Math.max(g.expected, x.expected);
      // One hour that is expected at this level makes the chance of the others pointless.
      if (x.percent === null || g.percent === null) Object.assign(g, { percent: null, percentIsMax: false });
      else {
        if (x.max || x.percent !== g.percent) g.percentIsMax = true;
        g.percent = Math.max(g.percent, x.percent);
      }
    }
  };
  hours.forEach((h, i) => {
    const until = hours[i + 1]?.at ?? h.at + hour;
    for (const x of hourHazards(h, operation)) add(x, i, h.at, until);
  });
  const last = hours.length ? hours[hours.length - 1].at + hour : now;
  for (const [k, d] of dayKinds.entries()) {
    const level = assess(d.c, operation, configAt(defaultConfig, last)).level ?? 1;
    if (level < 2 || !days) continue;
    days.hours.forEach((row, n) => {
      const at = days.from + n * hour;
      if (!row || at < last || row[k] < 50) return;
      const open = all.findLast((e) => e.key === d.key);
      if (at >= now + 72 * hour && (!open || at - open.end > hour)) return;
      // A later hour may make a spell longer, but not worse: these are only chances.
      if (open && at - open.end <= hour && open.i >= 0) open.end = at + hour;
      else add({ key: d.key, kind: d.kind, name: d.name, level, expected: 1, percent: row[k], max: true }, -1, at, at + hour);
    });
  }
  const pl = locale === "pl";
  return all
    .sort((a, b) => a.start - b.start || b.level - a.level)
    .map(({ key, expected, name, ...e }) => {
      void key; void expected;
      const [n, of, en, enOf] = names[name];
      const event = { ...e, name: pl ? n : en, of: pl ? of : enOf, text: "" };
      const day = when({ ...event, i: 0 }, now, locale);
      event.text = `${day[0].toUpperCase()}${day.slice(1)}: ${event.percent === null ? event.name[0].toLowerCase() + event.name.slice(1) : pl ? `${event.percent}% szans na ${event.of}` : `${event.percent}% chance of ${event.of}`}`;
      return event;
    });
}

/** At most three rows: the most serious first, later days only when there is room, shown in order of time. */
export function rows<T extends Pick<WeatherEvent, "i" | "start" | "end" | "level">>(events: T[], now: number): T[] {
  return events
    .filter((e) => e.end > now)
    .sort((a, b) => Number(a.i < 0) - Number(b.i < 0) || b.level - a.level || a.start - b.start)
    .slice(0, 3)
    .sort((a, b) => a.start - b.start);
}

const short = { pl: ["Nd.", "Pon.", "Wt.", "Śr.", "Czw.", "Pt.", "Sob."], en: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] };
const full = {
  pl: ["niedziela", "poniedziałek", "wtorek", "środa", "czwartek", "piątek", "sobota"],
  of: ["niedzieli", "poniedziałku", "wtorku", "środy", "czwartku", "piątku", "soboty"],
  to: ["niedzielę", "poniedziałek", "wtorek", "środę", "czwartek", "piątek", "sobotę"],
  on: ["w niedzielę", "w poniedziałek", "we wtorek", "w środę", "w czwartek", "w piątek", "w sobotę"],
  en: ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"],
};
const format = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Warsaw", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric", hourCycle: "h23" });
function wall(ms: number) {
  const p = Object.fromEntries(format.formatToParts(ms).map((x) => [x.type, Number(x.value)]));
  const date = Date.UTC(p.year, p.month - 1, p.day);
  return { date, week: new Date(date).getUTCDay(), h: p.hour, m: p.minute };
}
type Spell = Pick<WeatherEvent, "i" | "start" | "end">;
function shape(e: Spell, now: number) {
  const n = wall(now), a = wall(e.start), z = wall(e.end);
  // Midnight belongs to the evening that it ends.
  const last = wall(e.end - 1);
  const crosses = a.date !== last.date;
  return {
    n, a, z, last, crosses,
    ahead: (a.date - n.date) / 86400000,
    night: crosses && e.end - e.start < 24 * hour && a.h >= 18 && z.h <= 10,
    long: e.end - Math.max(e.start, now) >= 24 * hour,
  };
}
const clock = (t: { h: number; m: number }) =>
  `${t.h}:${String(t.m).padStart(2, "0")}`;
const usClock = (t: { h: number; m: number }) => `${t.h % 12 || 12}${t.m ? `:${String(t.m).padStart(2, "0")}` : ""}${t.h < 12 ? "AM" : "PM"}`;
const bare = (t: { h: number; m: number }, end = false) => `${end && !t.h && !t.m ? 24 : t.h}${t.m ? `:${String(t.m).padStart(2, "0")}` : ""}`;

/** "Jutro 1–9": the first column of a row. The same cases as in the app, see tests/fixtures/when.json. */
export function when(e: Spell, now: number, locale: Locale, display = false): string {
  const pl = locale === "pl";
  const { n, a, z, last, crosses, ahead, night, long } = shape(e, now);
  const small = (w: number) => (pl ? short.pl[w].toLowerCase() : short.en[w]);
  const time = (t: { h: number; m: number }, end = false) => display ? (pl ? clock(t) : usClock(t)) : bare(t, end);
  const midnight = !z.h && !z.m;
  if (e.start <= now) {
    const hourText = midnight ? (pl ? "północy" : "midnight") : display && !pl ? usClock(z) : clock(z);
    return `${pl ? "do" : "until"} ${long ? `${small(last.week)} ` : ""}${hourText}`;
  }
  const S = short[locale];
  if (e.i < 0) return crosses ? `${S[a.week]}/${small(last.week)}` : S[a.week];
  // Someone still awake after midnight may take "tomorrow" for the day after they sleep.
  const day = ahead === 0 ? (pl ? "Dziś" : "Today") : ahead === 1 && n.h >= 4 ? (pl ? "Jutro" : "Tomorrow") : S[a.week];
  const range = `${time(a)}–${time(z, true)}`;
  if (!crosses) return `${day} ${range}`;
  if (night) return ahead === 0 ? `${pl ? "Noc" : "Tonight"} ${range}` : `${S[a.week]}/${small(last.week)} ${range}`;
  return `${ahead === 0 ? day : S[a.week]} ${time(a)} ${pl ? "do" : "to"} ${small(last.week)} ${time(z, true)}`;
}

/** "w nocy z soboty na niedzielę, od 22:00 do 6:00": the same after a tap. */
export function whenLong(e: Spell, now: number, locale: Locale, display = false): string {
  const pl = locale === "pl";
  const { n, a, z, last, crosses, ahead, night } = shape(e, now);
  const midnight = !z.h && !z.m;
  const time = display && !pl ? usClock : clock;
  const A = time(a), Z = midnight ? (pl ? "północy" : "midnight") : time(z);
  if (e.start <= now) {
    if (n.date === last.date) return pl ? `do ${Z}` : `until ${Z}`;
    return pl ? `do ${full.of[last.week]}, ${Z}` : `until ${Z} on ${full.en[last.week]}`;
  }
  const names = pl ? full.pl : full.en;
  if (e.i < 0) return crosses ? (pl ? `od ${full.of[a.week]} do ${full.of[last.week]}` : `${names[a.week]} to ${names[last.week]}`) : names[a.week];
  if (!crosses) {
    const day = ahead === 0 ? (pl ? "dziś" : "today") : ahead === 1 && n.h >= 4 ? (pl ? "jutro" : "tomorrow") : pl ? full.on[a.week] : `on ${full.en[a.week]}`;
    return pl ? `${day} od ${A} do ${Z}` : `${day} from ${A} to ${Z}`;
  }
  if (night)
    return pl
      ? `w nocy z ${full.of[a.week]} na ${full.to[last.week]}, od ${A} do ${Z}`
      : `overnight from ${full.en[a.week]} to ${full.en[last.week]}, ${A} to ${Z}`;
  return pl ? `od ${full.of[a.week]} ${A} do ${full.of[last.week]} ${Z}` : `from ${A} on ${full.en[a.week]} to ${Z} on ${full.en[last.week]}`;
}

/** The sentence under the big number, or about the weather itself when nothing is left to chance. */
export function saying(e: Spell & Pick<WeatherEvent, "name" | "of" | "percent">, now: number, locale: Locale, display = false): string {
  const pl = locale === "pl";
  const { a, z, crosses } = shape(e, now);
  if (e.percent === null) return `${e.name}, ${whenLong(e, now, locale, display)}`;
  const time = e.start > now && e.i >= 0 && !crosses && (z.h || z.m)
    ? pl ? `między ${clock(a)} a ${clock(z)}` : `between ${display ? usClock(a) : clock(a)} and ${display ? usClock(z) : clock(z)}`
    : whenLong(e, now, locale, display);
  return pl ? `szans na ${e.of} ${time}` : `chance of ${e.of} ${time}`;
}
