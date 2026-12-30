import type { Locale, Snapshot } from "./model";

// METAR and TAF in plain words. The raw text always stays next to it, and what
// this file does not understand is left there instead of being guessed.
export type Row = [label: string, value: string];
export interface MetarView {
  at: number;
  raw: string;
  /** SPECI, correction, automatic station: only what the report says itself. */
  note: string | null;
  rows: Row[];
  /** One line for the earlier reports. */
  brief: string;
}
export interface TafView {
  at: number | null;
  end: number;
  raw: string;
  note: string | null;
  lines: Row[];
}
export interface Reports {
  metar: MetarView[];
  taf: TafView | null;
}

type Cloud = { cover: string; ft: number | null; kind: string | null };
type Group = {
  wind?: { speed: number; gust: number | null; from: number | null } | null;
  vis?: number | null;
  rvr: { runway: string; text: string }[];
  clouds: Cloud[];
  vv?: number | null;
  clear?: boolean;
  cavok?: boolean;
  weather: string[];
  over?: boolean;
  temperature?: string | null;
  dew?: string | null;
  qnh?: number | null;
  other: string[];
};

const zone = "Europe/Warsaw";
const nb = "\u00a0";
const words = {
  pl: {
    dirs: ["północny", "północno-wschodni", "wschodni", "południowo-wschodni", "południowy", "południowo-zachodni", "zachodni", "północno-zachodni"],
    cover: { FEW: "pojedyncze", SCT: "rozproszone", BKN: "dużo", OVC: "całe niebo" } as Record<string, string>,
    labels: { weather: "Zjawiska", vis: "Widzialność", rvr: "Na pasie", clouds: "Chmury", wind: "Wiatr", temperature: "Temperatura", qnh: "Ciśnienie" },
    none: "nie podano", calm: "bezwietrznie", changing: "zmienny", gusts: "porywy do", dew: "punkt rosy",
    more: `10${nb}km i więcej`, less: `poniżej 50${nb}m`, ground: "przy ziemi", from: "od", hidden: "niebo niewidoczne", up: "widać w górę na",
    noLow: "brak istotnych", storm: "burzowe", towering: "wypiętrzone", unknown: "ilość nieznana",
    above: "ponad ", below: "poniżej ", trend: { U: ", poprawia się", D: ", pogarsza się", N: ", bez zmian" } as Record<string, string>,
    speci: "Pomiar dodatkowy, zrobiony przy nagłej zmianie pogody", auto: "Pomiar automatyczny", cor: "Poprawiony pomiar", nil: "Lotnisko nie podało pomiaru",
    amended: "Prognoza zmieniona", corrected: "Prognoza poprawiona", cancelled: "Prognoza odwołana",
    good: "dobra widzialność", visibility: "widzialność", over: "koniec opadów i mgły", cavok: "dobra widzialność, bez niskich chmur", cloudsFrom: "chmury od", stormFrom: "chmury burzowe od", raw: "szczegóły w surowej depeszy",
  },
  en: {
    dirs: ["north", "northeast", "east", "southeast", "south", "southwest", "west", "northwest"],
    cover: { FEW: "a few", SCT: "scattered", BKN: "most of the sky", OVC: "the whole sky" } as Record<string, string>,
    labels: { weather: "Weather", vis: "Visibility", rvr: "On runway", clouds: "Cloud", wind: "Wind", temperature: "Temperature", qnh: "Pressure" },
    none: "not reported", calm: "calm", changing: "changing direction", gusts: "gusts up to", dew: "dew point",
    more: `10${nb}km or more`, less: `below 50${nb}m`, ground: "at the ground", from: "from", hidden: "sky not visible", up: "vertical visibility",
    noLow: "nothing significant", storm: "thunderclouds", towering: "towering clouds", unknown: "amount unknown",
    above: "over ", below: "below ", trend: { U: ", improving", D: ", getting worse", N: ", steady" } as Record<string, string>,
    speci: "Extra report, made when the weather changes suddenly", auto: "Automatic report", cor: "Corrected report", nil: "The airport did not provide a report",
    amended: "Amended forecast", corrected: "Corrected forecast", cancelled: "Forecast cancelled",
    good: "good visibility", visibility: "visibility", over: "no more rain, snow or fog", cavok: "good visibility, no low cloud", cloudsFrom: "cloud from", stormFrom: "thunderclouds from", raw: "details in the raw report",
  },
};

const kinds: Record<string, [pl: string, en: string, feminine?: boolean]> = {
  DZ: ["mżawka", "drizzle", true], RA: ["deszcz", "rain"], SN: ["śnieg", "snow"], SG: ["śnieg ziarnisty", "snow grains"], PL: ["deszcz lodowy", "ice pellets"],
  GR: ["grad", "hail"], GS: ["krupa", "small hail", true], IC: ["pył lodowy", "ice crystals"], UP: ["opad", "precipitation"],
};
const withKind: Record<string, string> = {
  DZ: "z mżawką", RA: "z deszczem", SN: "ze śniegiem", SG: "ze śniegiem ziarnistym", PL: "z deszczem lodowym", GR: "z gradem", GS: "z krupą", IC: "z pyłem lodowym", UP: "z opadem",
};
const single: Record<string, [pl: string, en: string]> = {
  FG: ["mgła", "fog"], FZFG: ["marznąca mgła", "freezing fog"], MIFG: ["mgła tuż przy ziemi", "shallow fog"], BCFG: ["płaty mgły", "patches of fog"], PRFG: ["mgła na części lotniska", "fog over part of the airport"],
  BR: ["zamglenie", "mist"], HZ: ["zmętnienie", "haze"], FU: ["dym", "smoke"], VA: ["pył wulkaniczny", "volcanic ash"], DU: ["pył", "dust"], SA: ["piasek", "sand"], PO: ["wiry pyłowe", "dust whirls"],
  SQ: ["szkwał", "squall"], FC: ["trąba powietrzna", "funnel cloud"], SS: ["burza piaskowa", "sandstorm"], DS: ["burza pyłowa", "dust storm"],
  TS: ["burza", "thunderstorm"], SH: ["przelotne opady", "showers"], BLSN: ["zamieć śnieżna", "blowing snow"], DRSN: ["śnieg nawiewany przy ziemi", "drifting snow"],
};

/** null: not a weather code. */
export function weatherName(code: string, locale: Locale): string | null {
  const m = code.match(/^(RE)?(VC)?([+-])?(TS|SH|FZ)?((?:[A-Z]{2})*)$/);
  if (!m) return null;
  const [, recent, nearby, sign = "", kind = "", rest] = m;
  const pl = locale === "pl", i = pl ? 0 : 1;
  let text: string;
  const whole = single[kind + rest];
  const list = rest.match(/../g) ?? [];
  if (whole) text = pl && sign === "+" && rest === "FC" ? "silna trąba powietrzna" : whole[i];
  else if (!list.length || list.some((k) => !kinds[k])) return null;
  else {
    const [first, ...more] = list;
    if (first === undefined) return null;
    const strong = sign === "+", weak = sign === "-";
    const feminine = !!kinds[first][2];
    const join = (l: string[]) => l.map((k) => (pl ? withKind[k] : kinds[k][1])).join(pl ? " i " : " and ").replace(/ i ze? /, " i ");
    if (kind === "TS") text = `${pl ? (strong ? "silna " : weak ? "słaba " : "") : strong ? "heavy " : weak ? "light " : ""}${pl ? "burza " : "thunderstorm with "}${join(list)}`;
    else {
      const strength = pl
        ? strong ? (feminine ? "silna " : "silny ") : weak ? (feminine ? "słaba " : "słaby ") : ""
        : strong ? "heavy " : weak ? "light " : "";
      const type = kind === "SH" ? (pl ? (feminine ? "przelotna " : "przelotny ") : "") : kind === "FZ" ? (pl ? (feminine ? "marznąca " : "marznący ") : "freezing ") : "";
      text = strength + type + kinds[first][i] + (more.length ? `${pl ? " " : " and "}${join(more)}` : "") + (!pl && kind === "SH" ? " showers" : "");
    }
  }
  if (nearby) text += pl ? " w okolicy" : " nearby";
  return recent ? `${pl ? "niedawno" : "recently"} ${text}` : text;
}

const number = (n: number, locale: Locale) => new Intl.NumberFormat(locale === "pl" ? "pl-PL" : "en-GB", { maximumFractionDigits: 1 }).format(n);
const kmh = (value: number, unit: string) => Math.round(unit === "MPS" ? value * 3.6 : value * 1.852);
function metres(m: number, locale: Locale) {
  const w = words[locale];
  if (m >= 9999) return w.more;
  if (m === 0) return w.less;
  return m >= 1000 ? `${number(m / 1000, locale)}${nb}km` : `${m}${nb}m`;
}
function height(ft: number, locale: Locale) {
  const m = ft * 0.3048;
  return ft === 0 ? words[locale].ground : `${ft < 1000 ? Math.round(m / 10) * 10 : Math.round(m / 100) * 100}${nb}m`;
}
const degrees = (t: string) => {
  const n = +t.replace("M", "");
  return `${t.startsWith("M") && n ? "−" : ""}${n}${nb}°C`;
};

function read(token: string, out: Group, locale: Locale) {
  const w = words[locale];
  let m: RegExpMatchArray | null;
  if ((m = token.match(/^(\d{3}|VRB|\/{3})(P?\d{2,3}|\/{2})(?:G(P?\d{2,3}))?(KT|MPS)$/))) {
    out.wind = m[2] === "//" ? null : {
      speed: kmh(+m[2].replace("P", ""), m[4]),
      gust: m[3] ? kmh(+m[3].replace("P", ""), m[4]) : null,
      from: /^\d{3}$/.test(m[1]) ? +m[1] : null,
    };
  } else if (/^\d{3}V\d{3}$/.test(token)) return;
  else if (token === "CAVOK") Object.assign(out, { cavok: true, clear: true, vis: 9999 });
  else if ((m = token.match(/^(\d{4})(?:NDV|N|NE|E|SE|S|SW|W|NW)?$/))) out.vis = Math.min(out.vis ?? 9999, +m[1]);
  else if (token === "////") out.vis ??= null;
  else if ((m = token.match(/^R(\d{2}[LCR]?)\/([PM])?(\d{4})(?:V([PM])?(\d{4}))?(FT)?\/?([UDN])?$/))) {
    const one = (q: string | undefined, v: string) => `${q === "P" ? w.above : q === "M" ? w.below : ""}${Math.round(+v * (m![6] ? 0.3048 : 1))}${nb}m`;
    out.rvr.push({ runway: m[1], text: (m[5] ? `${one(m[2], m[3])} – ${one(m[4], m[5])}` : one(m[2], m[3])) + (m[7] ? w.trend[m[7]] : "") });
  } else if ((m = token.match(/^(FEW|SCT|BKN|OVC|\/{3})(\d{3}|\/{3})(CB|TCU|\/{3})?$/)))
    out.clouds.push({ cover: w.cover[m[1]] ?? w.unknown, ft: m[2] === "///" ? null : +m[2] * 100, kind: m[3] === "CB" ? w.storm : m[3] === "TCU" ? w.towering : null });
  else if ((m = token.match(/^VV(\d{3}|\/{3})$/))) out.vv = m[1] === "///" ? null : +m[1] * 100;
  else if (/^(?:NSC|NCD|SKC|CLR)$/.test(token)) out.clear = true;
  else if (token === "NSW") out.over = true;
  else if ((m = token.match(/^(M?\d{2}|\/\/)\/(M?\d{2}|\/\/)?$/))) {
    out.temperature = m[1] === "//" ? null : degrees(m[1]);
    out.dew = !m[2] || m[2] === "//" ? null : degrees(m[2]);
  } else if ((m = token.match(/^Q(\d{4}|\/{4})$/))) out.qnh = m[1] === "////" ? null : +m[1];
  else {
    const name = weatherName(token, locale);
    if (name) out.weather.push(name);
    else out.other.push(token);
  }
}
const empty = (): Group => ({ rvr: [], clouds: [], weather: [], other: [] });

// A report carries only the day of the month. Take the month that puts it
// closest to now, so 31 December read on 1 January stays in the old year.
function when(day: number, hour: number, minute: number, now: number) {
  const d = new Date(now);
  return [-1, 0, 1]
    .filter((k) => new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + k, day)).getUTCDate() === day)
    // 24 is the midnight that ends the day, and Date.UTC counts it that way.
    .map((k) => Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + k, day, hour, minute))
    .sort((a, b) => Math.abs(a - now) - Math.abs(b - now))[0];
}
const format = (at: number, locale: Locale, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat(locale === "pl" ? "pl-PL" : "en-GB", { timeZone: zone, ...options }).format(new Date(at));
export const clock = (at: number) => format(at, "pl", { hour: "numeric", minute: "2-digit" });
function moment(at: number, now: number, locale: Locale) {
  const key = (t: number) => format(t, "en", { year: "numeric", month: "2-digit", day: "2-digit" });
  if (key(at) === key(now)) return clock(at);
  const pl = locale === "pl";
  if (key(at) === key(now + 86400000)) return pl ? `${clock(at)} jutro` : `${clock(at)} tomorrow`;
  if (key(at) === key(now - 86400000)) return pl ? `${clock(at)} wczoraj` : `${clock(at)} yesterday`;
  return `${clock(at)}, ${format(at, locale, { day: "numeric", month: "long" })}`;
}

function windText(wind: Group["wind"], locale: Locale) {
  const w = words[locale];
  if (!wind) return w.none;
  if (wind.speed === 0 && !wind.gust) return w.calm;
  const direction = wind.from === null ? w.changing : w.dirs[Math.round(wind.from / 45) % 8];
  return `${direction}, ${wind.speed}${nb}km/h${wind.gust ? `, ${w.gusts} ${wind.gust}${nb}km/h` : ""}`;
}
function cloudText(g: Group, locale: Locale) {
  const w = words[locale];
  if (g.vv !== undefined) return g.vv === null ? w.hidden : `${w.hidden}, ${w.up} ${height(g.vv, locale)}`;
  const known = g.clouds.filter((c) => c.ft !== null);
  if (!known.length) return g.clear ? w.noLow : w.none;
  // The first layer that hides more than half of the sky, otherwise the lowest one.
  const main = known.find((c) => c.cover === w.cover.BKN || c.cover === w.cover.OVC) ?? known[0];
  const storm = known.find((c) => c.kind);
  return `${w.from} ${height(main.ft!, locale)}, ${main.cover}${storm ? `; ${storm.kind} ${w.from} ${height(storm.ft!, locale)}` : ""}`;
}

export function readMetar(raw: string, now: number, locale: Locale): MetarView | null {
  const w = words[locale];
  const text = raw.replace(/=+\s*$/, "").trim();
  const t = text.split(/\s+/);
  let note: string | null = null;
  while (/^(?:METAR|SPECI|COR)$/.test(t[0] ?? "")) {
    if (t[0] === "SPECI") note = w.speci;
    if (t[0] === "COR") note ??= w.cor;
    t.shift();
  }
  if (!/^[A-Z]{4}$/.test(t.shift() ?? "")) return null;
  const m = t.shift()?.match(/^(\d\d)(\d\d)(\d\d)Z$/);
  if (!m) return null;
  const at = when(+m[1], +m[2], +m[3], now);
  if (t.includes("NIL")) return { at, raw: text, note: w.nil, rows: [], brief: w.nil };
  const g = empty();
  for (const x of t) {
    // The short forecast and the remarks at the end are not a measurement.
    if (/^(?:RMK|NOSIG|BECMG|TEMPO)$/.test(x)) break;
    if (x === "AUTO") note ??= w.auto;
    else if (x === "COR") note ??= w.cor;
    else read(x, g, locale);
  }
  const rows: Row[] = [];
  if (g.weather.length) rows.push([w.labels.weather, g.weather.join(", ")]);
  rows.push([w.labels.vis, g.vis == null ? w.none : metres(g.vis, locale)]);
  for (const r of g.rvr) rows.push([`${w.labels.rvr} ${r.runway}`, r.text]);
  rows.push([w.labels.clouds, cloudText(g, locale)], [w.labels.wind, windText(g.wind, locale)]);
  if (g.temperature) rows.push([w.labels.temperature, g.temperature + (g.dew ? `, ${w.dew} ${g.dew}` : "")]);
  if (g.qnh) rows.push([w.labels.qnh, `${g.qnh}${nb}hPa`]);
  const seen = g.vis == null ? "" : g.vis >= 9999 ? w.good : `${w.visibility} ${metres(g.vis, locale)}`;
  return { at, raw: text, note, rows, brief: [...g.weather, seen].filter(Boolean).join(", ") || w.none };
}

export function readTaf(raw: string, now: number, locale: Locale): TafView | null {
  const w = words[locale], pl = locale === "pl";
  const text = raw.replace(/=+\s*$/, "").replace(/\s+/g, " ").trim();
  const t = text.split(" ");
  let note: string | null = null;
  while (/^(?:TAF|AMD|COR)$/.test(t[0] ?? "")) {
    if (t[0] === "AMD") note = w.amended;
    if (t[0] === "COR") note = w.corrected;
    t.shift();
  }
  if (!/^[A-Z]{4}$/.test(t.shift() ?? "")) return null;
  let at: number | null = null;
  const issued = t[0]?.match(/^(\d\d)(\d\d)(\d\d)Z$/);
  if (issued) { at = when(+issued[1], +issued[2], +issued[3], now); t.shift(); }
  const span = (s?: string) => {
    const p = s?.match(/^(\d\d)(\d\d)\/(\d\d)(\d\d)$/);
    return p ? ([when(+p[1], +p[2], 0, now), when(+p[3], +p[4], 0, now)] as const) : null;
  };
  const valid = span(t.shift());
  if (!valid) return null;
  if (t[0] === "CNL") return { at, end: valid[1], raw: text, note: w.cancelled, lines: [] };
  type Part = { kind: "base" | "from" | "becmg" | "tempo" | "prob"; chance: number | null; from: number; to: number; g: Group };
  const parts: Part[] = [{ kind: "base", chance: null, from: valid[0], to: valid[1], g: empty() }];
  for (let i = 0; i < t.length; i++) {
    const x = t[i];
    const chance = x.match(/^PROB(\d\d)$/);
    const change = chance ? (t[i + 1] === "TEMPO" ? i + 1 : i) : i;
    if (chance || /^(?:BECMG|TEMPO)$/.test(x)) {
      const s = span(t[change + 1]);
      if (s) {
        parts.push({ kind: t[change] === "BECMG" ? "becmg" : t[change] === "TEMPO" ? "tempo" : "prob", chance: chance ? +chance[1] : null, from: s[0], to: s[1], g: empty() });
        i = change + 1;
        continue;
      }
    }
    const from = x.match(/^FM(\d\d)(\d\d)(\d\d)$/);
    if (from) { parts.push({ kind: "from", chance: null, from: when(+from[1], +from[2], +from[3], now), to: valid[1], g: empty() }); continue; }
    if (/^T[XN]M?\d\d\//.test(x)) continue;
    read(x, parts[parts.length - 1].g, locale);
  }
  const lines = parts.map((p): Row => {
    const a = moment(p.from, now, locale), z = moment(p.to, now, locale);
    const head = p.kind === "from" ? (pl ? `Od ${a}` : `From ${a}`)
      : p.kind === "becmg" ? (pl ? `Zmiana między ${a} a ${z}` : `Changing between ${a} and ${z}`)
      : p.kind === "tempo" ? (pl ? `Chwilami od ${a} do ${z}` : `At times from ${a} to ${z}`)
      : pl ? `Od ${a} do ${z}` : `From ${a} to ${z}`;
    const g = p.g, body: string[] = [...g.weather];
    if (g.over) body.push(w.over);
    if (g.cavok) body.push(w.cavok);
    else {
      if (g.vis != null) body.push(g.vis >= 9999 ? w.good : `${w.visibility} ${metres(g.vis, locale)}`);
      const known = g.clouds.filter((c) => c.ft !== null);
      const main = known.find((c) => c.cover === w.cover.BKN || c.cover === w.cover.OVC) ?? known[0];
      const storm = known.find((c) => c.kind === w.storm);
      if (g.vv !== undefined) body.push(cloudText(g, locale));
      else if (storm) body.push(`${w.stormFrom} ${height(storm.ft!, locale)}`);
      else if (main) body.push(`${w.cloudsFrom} ${height(main.ft!, locale)}`);
    }
    if (g.wind) {
      const wind = windText(g.wind, locale);
      body.push(wind === w.calm ? wind : pl ? `wiatr ${wind}` : g.wind.from === null ? `wind ${wind}` : wind.replace(",", " wind,"));
    }
    if (g.other.length || !body.length) body.push(w.raw);
    const s = body.join(", ");
    return [p.chance ? `${head}, ${p.chance}% ${pl ? "szans" : "chance"}` : head, s[0].toUpperCase() + s.slice(1)];
  });
  return { at, end: valid[1], raw: text, note, lines };
}

/** The latest reports first. Nothing older than six hours, that is a gap in the data. */
export function airportReports(snapshot: Pick<Snapshot, "history" | "taf" | "observed">, locale: Locale, now: number): Reports {
  const seen = new Set<string>();
  const metar = [...snapshot.history, ...(snapshot.observed ? [snapshot.observed] : [])]
    .map((o) => readMetar(o.raw, Date.parse(o.at) || now, locale))
    .filter((r): r is MetarView => !!r && r.at <= now + 5 * 60000 && now - r.at < 6 * 3600000 && !seen.has(r.raw) && !!seen.add(r.raw))
    .sort((a, b) => b.at - a.at)
    .slice(0, 4);
  const taf = snapshot.taf?.raw ? readTaf(snapshot.taf.raw, now, locale) : null;
  return { metar, taf: taf && taf.end > now ? taf : null };
}
