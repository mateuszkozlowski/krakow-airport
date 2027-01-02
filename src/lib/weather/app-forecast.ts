import { runInNewContext } from "node:vm";
import { parseMosmix, unzipSingle, mosmixUrl } from "./mosmix";
import { renderClaudePreview } from "./claude-preview";
import type { Kind, WeatherEvent } from "./events";
import type { WeatherWarning } from "./imgw";
import type { Reports } from "./reports";
import type { Locale, Snapshot } from "./model";

// Forecast for the Android app. The app must say exactly what the page says, so
// the sentences come from the page itself: the same template, the same patches.
// From app 1.6 a verdict also says what to draw: the level that is expected, a worse
// one that is only possible, and its chance. Older versions read the first three.
export type AppVerdict = [
  level: number | null, headline: string, detail: string,
  expected: number | null, possible: number | null, percent: number | null, kind: Kind | null,
];
/** Older versions read i, level and text of `next`. Hours after the timeline have i = -1. */
export type AppEvent = WeatherEvent;
export type AppConditions = {
  visibility: number | null;
  ceiling: number | null;
  weather: string[];
  wind: { direction: number | null; speed: number; gust: number | null };
  temperature: number | null;
  rvr: number | null;
  cloudsKnown: boolean;
  cloudCover: number | null;
};
export type AppHour = { t: number; c: AppConditions; dep: AppVerdict; arr: AppVerdict };
export type AppDays = { from: number; hours: ([fog: number, storm: number, snow: number] | null)[] };
/** The sentence about now, and what is still ahead: `i` is an index in `hours`. */
export type AppNow = {
  level: number;
  headline: string;
  detail: string;
  next: AppEvent[];
};
export type AppForecast = {
  version: 1;
  generatedAt: string;
  observedAt: string | null;
  hours: AppHour[];
  days: AppDays | null;
  /** Added in app 1.5. Older versions ignore both. */
  now: { dep: AppNow | null; arr: AppNow | null };
  reports: Reports;
  /** Added in app 1.6. The same spells as in `now`, also when there is no sentence about now. */
  events: { dep: AppEvent[]; arr: AppEvent[] };
  warnings: (WeatherWarning & { text: string })[];
};

const start = "\nconst D=";
// The last definition the sentences need.
const last = "\nconst ok=";

export function appPage(
  snapshot: Snapshot,
  now: number,
  locale: Locale,
  template: string,
  graphics: string,
  days: AppDays | null = null,
): Pick<AppForecast, "hours" | "now" | "events"> {
  const html = renderClaudePreview(snapshot, now, locale, template, {
    production: true,
    kind: "home",
    days,
  });
  const a = html.indexOf(start);
  const k = html.indexOf(last, a);
  const z = html.indexOf("\n", k + 1);
  if (a < 0 || k < a || z < k) throw new Error("Page sentences not found");
  // One line in this range prepares the page's own bars; the app draws its own.
  const definitions = html
    .slice(a, z)
    .split("\n")
    .filter((line) => !line.includes("querySelector"))
    .join("\n");
  const context: { window: object; document: object; out?: string } = {
    window: {},
    document: { documentElement: { lang: locale }, getElementById: () => null },
  };
  // Trusted code from this repository. A fresh context keeps its names apart.
  runInNewContext(
    `${graphics}\nvar Grafika=window.Grafika||Grafika;{${definitions}
const clean=h=>h.replace(/<svg[\\s\\S]*?<\\/svg>/g,"").replace(/<[^>]*>/g,"").trim();
const hours=H.map((x,i)=>{const o={t:x.t,c:{visibility:x.c.visibility,ceiling:x.c.ceiling,weather:x.c.weather,wind:{direction:x.c.wind.direction,speed:x.c.wind.speed??0,gust:x.c.wind.gust},temperature:x.c.temperature,rvr:x.c.rvr??null,cloudsKnown:!!x.c.cloudsKnown,cloudCover:x.c.cloudCover??null}};
for(const q of ["dep","arr"]){op=q;cur=i;const m=x.model[q];o[q]=[m.level,m.message,clean(why(x,rate(x))),m.expected,m.possible,m.chance??null,m.kind]}return o}),now={dep:null,arr:null};
const events={};
for(const q of ["dep","arr"]){const list=events[q]=KRK_NEXT[q].map(({when,say,...e})=>e),v=KRK_NOW[q];
/* App 1.5 shows the first one or two: the nearest trouble and the worst one. */
const later=list.filter(e=>e.i>0),top=[...later].sort((a,b)=>b.level-a.level||a.i-b.i)[0],first=top?[...new Set([later[0],top.level>2?top:later[0]])]:[];
if(v)now[q]={level:v.level,headline:v.headline,detail:v.detail,next:[...first,...list.filter(e=>!first.includes(e))]}}
out=JSON.stringify({hours,now,events})}`,
    context,
    { timeout: 1000 },
  );
  return JSON.parse(context.out ?? "") as Pick<AppForecast, "hours" | "now" | "events">;
}

const rate = (kml: string, name: string, size: number) => {
  const text = kml.match(new RegExp(`elementName="${name}">\\s*<dwd:value>([^<]*)<`))?.[1];
  const list = (text ?? "").trim().split(/\s+/).map((v) => (v === "-" ? NaN : Number(v)));
  return list.length === size ? list : null;
};

// Ten days of hourly chances: visibility below 1 km, thunderstorm, snow.
export function appDays(kml: string): AppDays {
  const { time } = parseMosmix(kml);
  const from = Date.parse(time[0]);
  if (time.some((t, i) => Date.parse(t) !== from + i * 3600000))
    throw new Error("Unexpected MOSMIX hours");
  const [fog, storm, snow] = ["VV10", "wwT", "wwS"].map((n) => rate(kml, n, time.length));
  if (!fog) throw new Error("MOSMIX without fog chances");
  const pct = (v?: number) => (v !== undefined && v >= 0 && v <= 100 ? Math.round(v) : 0);
  return {
    from,
    hours: time.map((_, i) =>
      fog[i] >= 0 && fog[i] <= 100 ? [pct(fog[i]), pct(storm?.[i]), pct(snow?.[i])] : null,
    ),
  };
}

export async function fetchAppDays(): Promise<AppDays & { issued: string }> {
  const response = await fetch(mosmixUrl, {
    cache: "no-store",
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) throw new Error("MOSMIX unavailable");
  const kml = unzipSingle(new Uint8Array(await response.arrayBuffer()));
  return { ...appDays(kml), issued: parseMosmix(kml).issued };
}
