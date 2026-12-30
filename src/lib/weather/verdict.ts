import { assessmentOutlook, type PassengerOutlook } from "./presentation";
import type { CurrentView } from "./current-view";
import type { Assessment, Conditions, Level, Locale, Observation, Operation, Period } from "./model";

// One sentence about the coming hours: how long the good or bad weather lasts.
// It never adds its own thresholds. Levels come from the same outlooks as the
// timeline, so the headline and the bars cannot disagree.
export interface Verdict {
  level: Level | null;
  headline: string;
  /** What it means for the flight. Empty when the page has more to say itself. */
  detail: string;
  /** The weather in the headline, without the hours. */
  name: string;
  /** Trouble from this moment on is still to be announced below the headline. */
  from: number;
}
export interface VerdictHour {
  at: number;
  source: "TAF" | "model" | null;
  outlook: PassengerOutlook;
  period: Period | null;
}

const hour = 3600000;
const zone = "Europe/Warsaw";
const part = (at: number, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("en-GB", { timeZone: zone, ...options }).format(new Date(at));
const dayKey = (at: number) => part(at, { year: "numeric", month: "2-digit", day: "2-digit" });
const onDay = {
  pl: ["w niedzielę", "w poniedziałek", "we wtorek", "w środę", "w czwartek", "w piątek", "w sobotę"],
  en: ["on Sunday", "on Monday", "on Tuesday", "on Wednesday", "on Thursday", "on Friday", "on Saturday"],
};

/** 6:00, północy, 6:00 jutro. The day appears only when the hour alone could mislead. */
export function until(at: number, now: number, locale: Locale) {
  const pl = locale === "pl";
  const [h, m] = part(at, { hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).split(":");
  const clock = h === "00" && m === "00" ? (pl ? "północy" : "midnight") : `${+h}:${m}`;
  if (at - now < 18 * hour) return clock;
  // Midnight belongs to the evening that it ends.
  const day = clock === "północy" || clock === "midnight" ? at - hour : at;
  if (dayKey(day) === dayKey(now)) return clock;
  if (dayKey(day) === dayKey(now + 24 * hour)) return `${clock} ${pl ? "jutro" : "tomorrow"}`;
  const names = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  return `${clock} ${onDay[locale][names.indexOf(part(day, { weekday: "short" }))]}`;
}

// The most important reason first, in the same order as on the page.
const order = [
  "funnelCloud", "volcanicAsh", "freezingRain", "lowRvr", "veryLowVisibility", "veryLowCeiling",
  "thunderstorm", "hail", "squall", "dustStorm", "windShear", "heavySnow", "lowVisibility",
  "lowCeiling", "crosswind", "variableWind", "strongWind", "snow", "reducedVisibility",
  "reducedCeiling", "heavyRain", "rvrBound", "deicing",
];
const names: Record<string, [pl: string, en: string]> = {
  funnel: ["Trąba powietrzna", "Funnel cloud"],
  ash: ["Pył wulkaniczny", "Volcanic ash"],
  ice: ["Marznący deszcz", "Freezing rain"],
  storm: ["Burza", "Thunderstorm"],
  hail: ["Grad", "Hail"],
  squall: ["Szkwał", "Squall"],
  dust: ["Burza pyłowa", "Dust storm"],
  shear: ["Nagłe zmiany wiatru", "Sudden wind changes"],
  snow: ["Śnieg", "Snow"],
  wind: ["Silny wiatr", "Strong wind"],
  rain: ["Ulewa", "Heavy rain"],
  deicing: ["Odladzanie samolotów", "Aircraft de-icing"],
  cloud: ["Niskie chmury", "Low cloud"],
  fog: ["Mgła", "Fog"],
  mist: ["Zamglenie", "Mist"],
  haze: ["Słaba widzialność", "Poor visibility"],
};
const groups: Record<string, string> = {
  funnelCloud: "funnel", volcanicAsh: "ash", freezingRain: "ice", veryLowCeiling: "cloud", lowCeiling: "cloud",
  reducedCeiling: "cloud", thunderstorm: "storm", hail: "hail", squall: "squall", dustStorm: "dust",
  windShear: "shear", heavySnow: "snow", snow: "snow", crosswind: "wind", variableWind: "wind",
  strongWind: "wind", heavyRain: "rain", deicing: "deicing",
};

export function cause(assessment: Pick<Assessment, "reasons">, c: Conditions | null) {
  const reason = order.find((key) => assessment.reasons.includes(key));
  if (!reason) return null;
  if (groups[reason]) return groups[reason];
  const here = (c?.weather ?? []).filter((code) => !/^(?:VC|RE)/.test(code));
  if (here.some((code) => code.endsWith("FG"))) return "fog";
  return here.includes("BR") ? "mist" : "haze";
}
function causeName(key: string, c: Conditions | null, locale: Locale) {
  const i = locale === "pl" ? 0 : 1;
  const weather = c?.weather ?? [];
  if (key === "fog") {
    if (weather.includes("FZFG")) return ["Marznąca mgła", "Freezing fog"][i];
    if (!weather.includes("FG")) return ["Płaty mgły", "Patches of fog"][i];
    if (c?.visibility != null && c.visibility < 550) return ["Gęsta mgła", "Dense fog"][i];
  }
  if (key === "ice" && !weather.some((code) => /FZ(?:RA|UP)/.test(code)))
    return ["Marznąca mżawka", "Freezing drizzle"][i];
  if (key === "snow" && weather.some((code) => /^\+.*SN/.test(code))) return ["Intensywny śnieg", "Heavy snow"][i];
  return names[key][i];
}

const likely = (o: PassengerOutlook) => o.headline ?? o.level;
/** The part of the forecast that the likely level comes from. PROB is only a chance. */
function hourCause(h: VerdictHour, operation: Operation) {
  const level = likely(h.outlook);
  if (!h.period || level === null || level < 2) return null;
  const parts = [
    { a: h.period[operation], c: h.period.conditions },
    ...h.period.scenarios.filter((s) => s.probability === null).map((s) => ({ a: s[operation], c: s.conditions })),
  ].filter((p) => (p.a.level ?? 0) >= 2).sort((x, y) => (y.a.level ?? 0) - (x.a.level ?? 0));
  return parts.map((p) => cause(p.a, p.c));
}

// How long flights catch up after fog. Weather data cannot settle it, so the
// sentence says "may" and the time is short: 3 hours, 4 after a longer fog.
const afterFog = 3 * hour, afterLongFog = 4 * hour;
/** When fog below the landing limits ended, if delays may still follow. */
export function fogEnded(
  history: Observation[],
  now: number,
  assess: (o: Observation) => Assessment,
): number | null {
  const list = history
    .map((o) => ({ at: Date.parse(o.at), o }))
    .filter((x) => Number.isFinite(x.at) && x.at <= now)
    .sort((a, b) => a.at - b.at);
  const bad = (o: Observation) => {
    const a = assess(o);
    return a.level !== null && a.level >= 3 && cause(a, o.conditions) === "fog";
  };
  let last = list.length - 1;
  while (last >= 0 && !bad(list[last].o)) last--;
  // The latest report itself still shows fog, or there was none at all.
  if (last < 0 || last === list.length - 1) return null;
  let first = last;
  // One better report inside a fog, or a gap up to 90 minutes, does not split it.
  for (let i = last - 1; i >= 0 && list[first].at - list[i].at <= 90 * 60000; i--) if (bad(list[i].o)) first = i;
  const spell = list.slice(first, last + 1);
  if (!spell.some((x) => assess(x.o).level === 4 && bad(x.o))) return null;
  const end = list[last + 1].at;
  // A single good report right after fog proves nothing yet.
  if (list[list.length - 1].at - list[last].at < 30 * 60000) return null;
  const limit = end - list[first].at >= 2 * hour ? afterLongFog : afterFog;
  return now - end <= limit ? end : null;
}

export function verdict(input: {
  now: number;
  locale: Locale;
  operation: Operation;
  current: CurrentView;
  /** The present hour from the forecast, used when there is no fresh report. */
  present: VerdictHour | null;
  /** Full hours after now, in order. The first element has index 1 on the axis. */
  hours: VerdictHour[];
  fogEnded: number | null;
}): Verdict | null {
  const { now, locale, operation, current, hours } = input;
  const pl = locale === "pl";
  const measured = current.fresh;
  const outlook: PassengerOutlook = measured
    ? { level: current.level, message: current.message }
    : (input.present?.outlook ?? { level: null, message: "" });
  const level = likely(outlook);
  // Not enough data about the present: the page says so itself.
  if (level === null || !hours.length) return null;
  const note = measured ? "" : pl ? "Nie ma świeżego pomiaru, to ocena z samej prognozy." : "There is no recent report, so this comes from the forecast alone.";
  const text = (...parts: string[]) => parts.filter(Boolean).join(" ");
  const last = hours.length;
  // Where the airport forecast ends, nobody knows the cloud height any more.
  const known = (i: number) => likely(hours[i].outlook) !== null;
  const trouble = (i: number) => (hours[i].outlook.level ?? 0) >= 2 || !!hours[i].outlook.warning;
  const span = (i: number, open: boolean) => {
    const at = i < last ? hours[i].at : hours[last - 1].at + hour;
    return pl ? `${open ? "co najmniej " : ""}do ${until(at, now, "pl")}` : `until ${open ? "at least " : ""}${until(at, now, "en")}`;
  };

  if (level >= 2) {
    const a = measured ? current.assessment : null;
    const here = measured
      ? cause(a!, current.conditions)
      : (hourCause(input.present!, operation)?.[0] ?? null);
    if (!here) return null;
    const name = causeName(here, measured ? current.conditions : input.present!.period!.conditions, locale);
    const same = (i: number) => i < last && !!hourCause(hours[i], operation)?.includes(here);
    let end = 0;
    // One better hour in between does not end the trouble.
    while (same(end) || (end > 0 && same(end + 1))) end++;
    const effect = assessmentOutlook({ level }, locale, operation).message;
    if (!end) {
      const better = known(0) && !trouble(0);
      return {
        level, name, headline: name, from: hours[0].at,
        detail: text(effect, better ? (pl ? "Prognoza zapowiada poprawę w ciągu godziny." : "The forecast expects better weather within an hour.") : "", note),
      };
    }
    const open = end >= last || !known(end) || (hours[end - 1].source === "TAF" && hours[end].source === "model");
    return { level, name, headline: `${name} ${span(end, open)}`, detail: text(effect, note), from: end < last ? hours[end].at : hours[last - 1].at + hour };
  }

  if (input.fogEnded !== null && measured)
    return {
      level: 2, name: "", from: hours[0].at,
      headline: pl ? "Mgła ustąpiła" : "The fog has lifted",
      detail: pl ? "Samoloty mogą jeszcze odrabiać opóźnienia." : "Flights may still be catching up.",
    };

  let end = 0;
  while (end < last && known(end) && !trouble(end)) end++;
  const calm = pl ? "Spokojnie" : "Good conditions";
  const result = (headline: string): Verdict => ({ level: 1, name: "", headline, detail: note, from: hours[0].at });
  if (end === last) return result(pl ? "Spokojnie dziś i jutro" : "Good conditions today and tomorrow");
  if (!end) return trouble(0) ? result(pl ? "Teraz spokojnie" : "Good conditions for now") : null;
  // A window of an hour or two that ends only for lack of data says little.
  if (!trouble(end) && end < 3) return result(pl ? "Teraz spokojnie" : "Good conditions for now");
  return result(`${calm} ${span(end, !trouble(end))}`);
}
