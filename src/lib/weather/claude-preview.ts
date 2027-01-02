import { claudeRoutes } from "../claude-routes";
import { partnerScriptTag } from "../partner-script";
import { currentView } from "./current-view";
import { weatherInsights } from "./insights";
import { validRvrReadings } from "./rvr";
import { updatedPages } from "../page-dates";
import { productAboutContent } from "./product-about";
import { addPartnerContent } from "./partner-content";
import { addAppPromo } from "../app/promo";
import { shareForecastPeriod } from "./forecast";
import { passengerOutlook, visibilityText, type PassengerOutlook } from "./presentation";
import { warningHeadline, warningsFor } from "./imgw";
import { hourHazards, rows, saying, weatherEvents, when, type DayChances, type EventHour, type Kind, type WeatherEvent } from "./events";
import { assess, configAt, defaultConfig } from "./engine";
import { airportReports } from "./reports";
import { fogEnded, verdict, type Verdict } from "./verdict";
import type { Assessment, Conditions, Locale, Snapshot } from "./model";

/** The level to draw: what the headline says. Good visibility without a known cloud base counts as calm. */
const expectedLevel = (o: PassengerOutlook) => (o.tone === "visibility" ? 1 : o.headline ?? o.level);

const missing: Assessment = {
  level: null,
  reasons: ["missing"],
  crosswind: null,
  basis: "missing",
};
function assessment(a: Assessment | undefined) {
  return [
    a?.level ?? null,
    a?.reasons ?? ["missing"],
    a?.crosswind ?? null,
    a?.basis ?? "missing",
  ];
}
function conditions(
  c: Conditions | null | undefined,
  cloudsReported = true,
) {
  const readings = validRvrReadings(c?.rvr ?? []);
  const runway = readings.reduce(
    (best, item) => (!best || item.min < best.min ? item : best),
    readings[0],
  );
  return [
    c?.visibility ?? null,
    c?.ceiling ?? null,
    c?.weather ?? [],
    c?.wind?.direction ?? null,
    c?.wind?.speed ?? null,
    c?.wind?.gust ?? null,
    c?.temperature ?? null,
    runway?.min ?? null,
    runway?.minQualifier ?? null,
    // METAR and TAF without a ceiling mean that clouds do not limit landing.
    // The area model says nothing about cloud height, so there it is unknown.
    c != null && (c.ceiling !== null || c.cavok || cloudsReported),
    c?.cloudCover ?? null,
  ];
}
const cloudText = {
  pl: { free: "bez wpływu", unknown: "nieznane" },
  en: { free: "no effect", unknown: "unknown" },
};
// The DWD forecast gives the share of the sky covered, but no cloud height.
const coverText = {
  pl: ["pochmurno", "częściowe", "brak"],
  en: ["overcast", "partial", "none"],
};
// Templates are edited independently of this file. A silent miss would publish
// the prototype's sample data, so every miss is logged and fails the tests.
function patch(html: string, from: string | RegExp, to: string | ((match: string) => string)) {
  const next = typeof to === "string" ? html.replace(from, () => to) : html.replace(from, to);
  if (next === html) console.error(`Claude template patch missed: ${String(from).slice(0, 90)}`);
  return next;
}
function htmlText(value: string) {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}
function safeJson(value: unknown) {
  return JSON.stringify(value).replace(/</g, "\\u003c");
}

export function renderClaudePreview(
  snapshot: Snapshot,
  now: number,
  locale: Locale,
  template: string,
  options: ClaudeDocumentOptions = {},
) {
  let html = template;
  const dep = currentView(snapshot, "departure", locale, now);
  const arr = currentView(snapshot, "arrival", locale, now);
  const data: unknown[][] = [
    [
      now,
      "o",
      null,
      assessment(dep.assessment),
      assessment(arr.assessment),
      conditions(dep.conditions, !snapshot.observed?.raw.match(/\/{6}|\b(?:VV|BKN|OVC)\/\/\//)),
      [],
    ],
  ];
  const results: { dep: ReturnType<typeof passengerOutlook>; arr: ReturnType<typeof passengerOutlook> }[] = [
    {
      dep: { level: dep.level, message: dep.message },
      arr: { level: arr.level, message: arr.message },
    },
  ];
  const first = (Math.floor(now / 3600000) + 1) * 3600000;
  for (let at = first; at <= now + 48 * 3600000; at += 3600000) {
    const p = shareForecastPeriod(snapshot, new Date(at).toISOString(), now);
    data.push([
      at,
      p?.source === "TAF" ? "T" : "m",
      null,
      assessment(p?.departure ?? missing),
      assessment(p?.arrival ?? missing),
      conditions(p?.conditions, p?.source === "TAF"),
      (p?.scenarios ?? []).map((s) => [
        s.kind,
        s.probability,
        conditions(s.conditions, p?.source === "TAF"),
        assessment(s.departure),
        assessment(s.arrival),
      ]),
    ]);
    results.push({
      dep: passengerOutlook(p, "departure", locale),
      arr: passengerOutlook(p, "arrival", locale),
    });
  }
  const selectedMs = options.initialAt ? Date.parse(options.initialAt) : NaN;
  if (
    Number.isFinite(selectedMs) &&
    selectedMs > now &&
    selectedMs <= now + 48 * 3600000 &&
    !data.some((row) => row[0] === selectedMs)
  ) {
    const p = shareForecastPeriod(
      snapshot,
      new Date(selectedMs).toISOString(),
      now,
    );
    const position = data.findIndex(
      (row, i) => i > 0 && Number(row[0]) > selectedMs,
    );
    const index = position < 0 ? data.length : position;
    data.splice(index, 0, [
      selectedMs,
      p?.source === "TAF" ? "T" : "m",
      null,
      assessment(p?.departure ?? missing),
      assessment(p?.arrival ?? missing),
      conditions(p?.conditions, p?.source === "TAF"),
      (p?.scenarios ?? []).map((s) => [
        s.kind,
        s.probability,
        conditions(s.conditions, p?.source === "TAF"),
        assessment(s.departure),
        assessment(s.arrival),
      ]),
    ]);
    results.splice(index, 0, {
      dep: passengerOutlook(p, "departure", locale),
      arr: passengerOutlook(p, "arrival", locale),
    });
  }
  // Where the airport forecast ends in bad weather, a model without cloud height
  // must not turn the very next hours green.
  for (const [i, row] of data.entries()) {
    const level = (row[4] as unknown[])[0];
    if (row[1] !== "T" || data[i + 1]?.[1] !== "m" || typeof level !== "number" || level < 3) continue;
    for (let k = i + 1; k <= i + 3 && data[k]?.[1] === "m"; k++)
      if (results[k].arr.tone === "visibility")
        results[k].arr = { level: null, message: locale === "pl" ? "Za mało danych do oceny." : "Not enough forecast data." };
  }
  for (const [i, row] of data.entries()) {
    const from = Number(row[0]);
    const message = warningHeadline(snapshot, locale, from, i ? from + 3600000 : from + 1);
    if (!message) continue;
    for (const op of ["dep", "arr"] as const) {
      const outlook = results[i][op];
      if (outlook.tone || (outlook.headline ?? outlook.level) === 1)
        results[i][op] = { ...outlook, message, warning: true };
    }
  }
  const now48: { dep: Verdict | null; arr: Verdict | null } = { dep: null, arr: null };
  for (const op of ["dep", "arr"] as const) {
    const operation = op === "dep" ? "departure" : "arrival";
    // An IMGW warning for this very moment already has its own headline.
    if (results[0][op].warning) continue;
    const at = (t: number) => shareForecastPeriod(snapshot, new Date(t).toISOString(), now);
    const present = at(now);
    now48[op] = verdict({
      now, locale, operation, current: op === "dep" ? dep : arr,
      present: present && { at: now, source: present.source, period: present, outlook: passengerOutlook(present, operation, locale) },
      hours: data.flatMap((row, i) => {
        const t = Number(row[0]);
        if (!i || t % 3600000) return [];
        const period = at(t);
        return [{ at: t, source: period?.source ?? null, period, outlook: results[i][op] }];
      }),
      fogEnded: fogEnded(snapshot.history, now, (o) => assess(o.conditions, "arrival", configAt(defaultConfig, o.at))),
    });
    // The first bar and the headline show the same colour.
    const level = now48[op]?.level;
    if (level && level > (results[0][op].level ?? 0) && (dep.fresh || level > 1)) results[0][op] = { ...results[0][op], level, message: now48[op]!.headline };
  }
  const warnings = warningsFor(snapshot, locale, now);
  // The same spells and the same levels for the page and for the app.
  const events = { dep: [] as PageEvent[], arr: [] as PageEvent[] };
  const levels = { dep: [] as HourLevels[], arr: [] as HourLevels[] };
  for (const op of ["dep", "arr"] as const) {
    const operation = op === "dep" ? "departure" : "arrival";
    const hours: EventHour[] = data.map((row, i) => {
      const at = Number(row[0]);
      const outlook = results[i][op];
      if (!i && dep.fresh) return { at, source: "TAF", outlook, conditions: dep.conditions, scenarios: [] };
      const p = shareForecastPeriod(snapshot, new Date(at).toISOString(), now);
      return { at, source: p?.source ?? null, outlook, conditions: p?.conditions ?? null, scenarios: p?.scenarios ?? [] };
    });
    levels[op] = hours.map((h) => {
      const expected = expectedLevel(h.outlook);
      const { level } = h.outlook;
      return {
        expected,
        possible: level !== null && level > (expected ?? 0) ? level : null,
        kind: hourHazards(h, operation)[0]?.kind ?? null,
      };
    });
    events[op] = weatherEvents(hours, operation, locale, now, options.days ?? null)
      .map((e) => ({ ...e, when: when(e, now, locale, true), say: saying(e, now, locale, true) }));
  }
  if (
    options.requested &&
    (!Number.isFinite(selectedMs) ||
      selectedMs <= now ||
      selectedMs > now + 48 * 3600000)
  ) {
    const message =
      locale === "pl"
        ? "Nie mam prognozy dla wybranej godziny. Poniżej bieżące warunki."
        : "There is no forecast for the selected time. Current conditions are shown below.";
    html = html.replace(
      "<h1>",
      `<p id="krk-invalid-time" class="why" role="status">${message}</p><h1>`,
    );
  }
  const initialIndex = data.findIndex(
    (row, i) => i > 0 && row[0] === selectedMs,
  );
  const initial = initialIndex > 0 ? initialIndex : 0;
  const initialOp = options.operation === "departure" ? "dep" : "arr";
  const insights = weatherInsights(snapshot, locale, now);
  const initialOutlook = results[initial][initialOp];
  const initialVerdict = initial ? null : now48[initialOp];
  const initialMessage = initialVerdict?.headline ?? initialOutlook.message;
  const initialPeriod = initial
    ? shareForecastPeriod(snapshot, new Date(selectedMs).toISOString(), now)
    : null;
  const initialConditions = initial
    ? initialPeriod?.conditions
    : dep.conditions;
  const initialSummary = (() => {
    if (initialVerdict?.detail) return initialVerdict.detail;
    if (initialOutlook.tone !== "visibility" || !initialConditions) return "";
    const { visibility } = initialConditions;
    const weather = initialConditions.weather.filter((code) => !/^(?:VC|RE)/.test(code));
    const rain = weather.filter((code) => code.includes("RA"));
    const precipitation = weather.some((code) => /RA|DZ/.test(code))
      ? rain.length
        ? rain.some((code) => code.includes("SH"))
          ? locale === "pl" ? "przelotny deszcz" : "rain showers"
          : rain.every((code) => code.startsWith("-"))
            ? locale === "pl" ? "słaby deszcz" : "light rain"
            : locale === "pl" ? "deszcz" : "rain"
        : locale === "pl" ? "mżawka" : "drizzle"
      : weather.some((code) => /SN|SG|PL/.test(code))
        ? locale === "pl" ? "śnieg" : "snow"
        : "";
    const visible = visibility !== null && visibility >= 5000
      ? locale === "pl" ? "dobra widzialność" : "good visibility"
      : visibility !== null && visibility >= 1500
        ? weather.includes("BR")
          ? locale === "pl" ? "lekkie zamglenie" : "light mist"
          : locale === "pl" ? "nieco słabsza widzialność" : "slightly reduced visibility"
        : "";
    const summary = [precipitation, visible].filter(Boolean).join(", ");
    return summary ? `${summary[0].toLocaleUpperCase(locale)}${summary.slice(1)}.` : "";
  })();
  const cloudsKnown = Boolean((data[initial][5] as unknown[])[9]);
  const fromModel = data[initial][1] === "m";
  const v = fromModel && initialConditions?.visibility === 999
    ? "<1 km"
    : visibilityText(initialConditions?.visibility ?? null, locale);
  const cover = cloudsKnown ? null : (initialConditions?.cloudCover ?? null);
  const ceiling =
    initialConditions?.ceiling == null
      ? cover !== null
        ? coverText[locale][cover >= 75 ? 0 : cover >= 15 ? 1 : 2]
        : cloudText[locale][cloudsKnown ? "free" : "unknown"]
      : `${fromModel ? "<" : ""}${Math.round((initialConditions.ceiling * 0.3048) / 10) * 10} m`;
  const wind = initialConditions?.wind
    ? `${Math.round(initialConditions.wind.speed * 1.852)} km/h`
    : locale === "pl"
      ? "nieznany"
      : "unknown";
  const cells = (
    locale === "pl"
      ? [
          ["Widzialność", v],
          ["Chmury", ceiling],
          ["Wiatr", wind],
        ]
      : [
          ["Visibility", v],
          ["Clouds", ceiling],
          ["Wind", wind],
        ]
  )
    .map(
      ([label, value], index) =>
        `<div><dt>${label}</dt><dd class="v">${value}${!initial && (index === 0 ? insights.trend : index === 1 ? insights.cloudTrend : null) ? `<small>${htmlText((index === 0 ? insights.trend : insights.cloudTrend)!)}</small>` : ""}</dd></div>`,
    )
    .join("");
  if (options.production && (initial || options.operation === "departure")) {
    const query = new URLSearchParams();
    if (initial && options.initialAt) query.set("at", options.initialAt);
    query.set("operation", initialOp === "arr" ? "arrival" : "departure");
    html = patch(
      html,
      /<a href="(?:home|nowa)\.html" lang="(?:en|pl)">/,
      (link) => link.replace('.html"', `.html?${query.toString().replace(/&/g, "&amp;")}"`),
    );
  }
  html = html
    .replace('<button id="arr">', `<button id="arr" aria-pressed="${initialOp === "arr"}">`)
    .replace('<button id="dep">', `<button id="dep" aria-pressed="${initialOp === "dep"}">`)
    .replace(
      '<p class="hd" id="h"></p>',
      `<p class="hd${initialMessage.length > 31 ? " long" : ""}" id="h"${initialVerdict ? ` style="--t:var(--t${initialVerdict.level})"` : initialOutlook.warning ? ' style="--t:var(--t2)"' : initialOutlook.tone === "visibility" ? ' style="--t:var(--t1)"' : ""}>${initialMessage}</p>`,
    )
    .replace(
      '<p class="why" id="why"></p>',
      `<p class="why" id="why">${initialSummary}</p>`,
    )
    .replace(
      '<dl class="dt" id="dt"></dl>',
      `<dl class="dt" id="dt">${cells}</dl>`,
    );
  const rvr = !initial ? insights.rvr : null;
  // Room for the rows below the scene before the script fills them in.
  const named = (e: { kind: string | null; name: string }) => initialVerdict?.headline.startsWith(e.kind === "wind" ? (locale === "pl" ? "Silny wiatr" : "Strong wind") : e.name);
  const count = rows(events[initialOp].filter((e) => e.start > now || !named(e)), now).length + (warnings.length ? 1 : 0);
  if (count) {
    html = patch(html, '<section class="hero" id="hero"', `<section class="hero" id="hero" style="--rh:${Math.max(142, count * 50 + 36)}px;--rd:212px"`);
    html = patch(html, '<ul class="rows" id="rows"', `<ul class="rows" id="rows" style="--rn:${count * 50 + 12}px"`);
  }
  if (rvr) html = html.replace('<p class="runway-reading" id="runway-reading" hidden></p>', `<p class="runway-reading" id="runway-reading">${htmlText(rvr)}</p>`);
  html = html.replace('let KRK_INSIGHTS={"trend":null,"cloudTrend":null,"rvr":null,"rvrMarker":null};', `let KRK_INSIGHTS=${safeJson(insights)};`);
  // Preserve the submitted HTML and its visual code on disk; replace only the
  // prototype's hard-coded data at response time with the application's model.
  html = patch(
    html,
    /const D=\[[^\n]*;\n/,
    `const D=${safeJson(data)};\nconst KRK_RESULTS=${safeJson(results.map((r, i) => ({ dep: { ...r.dep, ...levels.dep[i] }, arr: { ...r.arr, ...levels.arr[i] } })))};\nconst KRK_INITIAL=${safeJson({ index: initial, op: initialOp })};\nlet KRK_OBS=${safeJson(dep.fresh && dep.observedAt ? new Intl.DateTimeFormat(locale === "pl" ? "pl-PL" : "en-US", { timeZone: "Europe/Warsaw", hour: "numeric", minute: "2-digit", hour12: locale === "en" }).format(new Date(dep.observedAt)).replace(/^0(?=\d)/, "") : null)};\n`,
  );
  html = patch(
    html,
    "let KRK_NOW=null,KRK_REPORTS=null,KRK_NEXT={arr:[],dep:[]},KRK_WARN=[];",
    `let KRK_NOW=${safeJson(now48)};\nlet KRK_REPORTS=${safeJson(airportReports(snapshot, locale, now))};\nlet KRK_NEXT=${safeJson(events)};\nlet KRK_WARN=${safeJson(warnings)};`,
  );
  html = patch(
    html,
    "let op='arr',cur=0,sc=null,flip=false;",
    "H.forEach((x,i)=>x.model=KRK_RESULTS[i]);\nlet op='arr',cur=0,sc=null,flip=false;",
  );
  html = patch(
    html,
    "const cond=([v,c,wx,dir,sp,g,T])",
    "const cond=([v,c,wx,dir,sp,g,T,rr,rrq,cl,cc])",
  );
  html = patch(
    html,
    "temperature:T,rvr:null",
    "temperature:T,rvr:rr,rvrQualifier:rrq,cloudsKnown:!!cl,cloudCover:cc",
  );
  html = patch(
    html,
    "ev=([level,reasons,cross])=>({level,reasons,cross})",
    "ev=([level,reasons,cross,basis])=>({level,reasons,cross,basis})",
  );
  html = patch(
    html,
    "h:q.getHours(),d:q.getDate()",
    locale === "en" ? "h:q.getHours(),hm:us(q.getHours(),q.getMinutes()),d:q.getDate()" : "h:q.getHours(),hm:q.getHours()+':'+String(q.getMinutes()).padStart(2,'0'),d:q.getDate()",
  );
  html = patch(html, "hh=x.h+':00'", "hh=x.hm");
  html = patch(html, /H\[cur\]\.h\+':00'/g, "H[cur].hm");
  html = patch(html, /\$\{day\(x\)\} \$\{x\.h\}:00/g, "${day(x)} ${x.hm}");
  html = patch(
    html,
    /const keep=\(\)=>\{try\{history\.replaceState[\s\S]*?catch\{\}\},pick=/,
    "const keep=()=>{try{document.getElementById('krk-invalid-time')?.remove();const u=new URL(location.href);u.hash='';if(cur)u.searchParams.set('at',new Date(H[cur].t).toISOString());else u.searchParams.delete('at');u.searchParams.set('operation',op==='arr'?'arrival':'departure');history.replaceState(null,'',u);const l=document.querySelector('nav a[lang]');l.search=u.search}catch{}},pick=",
  );
  html = patch(
    html,
    "op=h?(h.startsWith('przylot')?'arr':'dep'):'arr';cur=m?Math.min(N-1,+m[1]):0;",
    "op=h?h.startsWith('przylot')?'arr':'dep':KRK_INITIAL.op;cur=m?Math.min(N-1,+m[1]):h?0:KRK_INITIAL.index;",
  );
  html = patch(
    html,
    "e.currentTarget.hash=location.hash",
    "e.currentTarget.search=location.search;e.currentTarget.hash=location.hash",
  );

  html = patch(html, "function rate(x){", "function rawRate(x){");
  html = patch(
    html,
    "const P={",
    "function rate(x){const r=rawRate(x),model=x.model[op];if(r.l!==model.level){r.m=null;r.s=null}return {...r,l:model.level}}\nconst P={",
  );
  html = patch(html, ":HEAD(r.l)", ":x.model[op].message");
  html = patch(
    html,
    "$('h').style.setProperty('--t',`var(--t${V?V.level:r.l??0})`)",
    "$('h').style.setProperty('--t',`var(--t${V?V.level:x.model[op].warning?2:({visibility:1,chance:0})[x.model[op].tone]??x.model[op].headline??r.l??0})`)",
  );
  // Keep the text and timeline usable if WebGL is unavailable or lost.
  html = patch(
    html,
    "try{sc=new Scena($('c'))}catch(e){console.error(e);sc=null}",
    "try{sc=new Scena($('c'))}catch(e){console.error(e);sc=null}if(!sc?.ok)$('c').style.visibility='hidden';$('c').addEventListener('webglcontextlost',e=>{e.preventDefault();if(sc)sc.ok=false;$('c').style.visibility='hidden';draw()});$('c').addEventListener('webglcontextrestored',()=>{try{sc=new Scena($('c'));$('c').style.visibility='';draw()}catch{sc=null}});",
  );
  // Refresh only the prototype's data; the supplied DOM, CSS and scene stay intact.
  html = patch(
    html,
    /(?:W=Grafika|\}),N=D\.length,DAY=/,
    (match) => match.replace(",N=", ";let N=").replace(",DAY=", ";const DAY="),
  );
  html = patch(
    html,
    /^\$\('when'\)\.innerHTML=.*$/m,
    (line) => `function populateWhen(){${line}}populateWhen();`,
  );
  const refreshCode = String.raw`
let krkLastRefresh=Date.now(),krkRefreshing=false,krkHeld=null;
/* New data waits until the finger leaves the timeline or the scene. */
$('hero').addEventListener('pointerdown',()=>{krkHeld=()=>{}});for(const k of['pointerup','pointercancel'])addEventListener(k,()=>{const done=krkHeld;krkHeld=null;if(done)done()});
async function krkRefreshWeather(){
 if(document.hidden||krkRefreshing)return;krkRefreshing=true;
 try{
  const u=new URL('/api/claude-preview',location.origin);u.searchParams.set('lang',document.documentElement.lang==='en'?'en':'pl');u.searchParams.set('operation',op==='arr'?'arrival':'departure');if(cur)u.searchParams.set('at',new Date(H[cur].t).toISOString());
  const response=await fetch(u,{cache:'no-store',signal:AbortSignal.timeout(15000)});if(!response.ok)throw Error('weather');const body=await response.text();
  const raw=body.match(/^const D=([^\n]*);$/m),res=body.match(/^const KRK_RESULTS=([^\n]*);$/m),obs=body.match(/^let KRK_OBS=([^\n]*);$/m),ins=body.match(/^let KRK_INSIGHTS=([^\n]*);$/m),say=body.match(/^let KRK_NOW=([^\n]*);$/m),rep=body.match(/^let KRK_REPORTS=([^\n]*);$/m),nxt=body.match(/^let KRK_NEXT=([^\n]*);$/m),war=body.match(/^let KRK_WARN=([^\n]*);$/m);if(!raw||!res||!obs||!ins||!say||!rep||!nxt||!war)throw Error('weather');
  const rows=JSON.parse(raw[1]),scores=JSON.parse(res[1]),insights=JSON.parse(ins[1]);if(!insights||typeof insights!=='object')throw Error('weather');if(!Array.isArray(rows)||rows.length!==scores.length||rows.length<1)throw Error('weather');
  const next=rows.map(([t,src,ens,d,a,c,sc],i)=>{const q=new Date(new Date(t).toLocaleString('en-US',{timeZone:'Europe/Warsaw'}));return{t,src,ens,h:q.getHours(),hm:document.documentElement.lang==='en'?us(q.getHours(),q.getMinutes()):q.getHours()+':'+String(q.getMinutes()).padStart(2,'0'),d:q.getDate(),w:q.getDay(),c:cond(c),dep:ev(d),arr:ev(a),sc:sc.map(([k,p,c,d,a])=>({k,p,c:cond(c),dep:ev(d),arr:ev(a)})),model:scores[i]}});
  if(krkHeld)await new Promise(done=>krkHeld=done);
  const selected=cur?H[cur].t:null;H.splice(0,H.length,...next);N=H.length;KRK_OBS=JSON.parse(obs[1]);KRK_INSIGHTS=insights;KRK_NOW=JSON.parse(say[1]);KRK_REPORTS=JSON.parse(rep[1]);KRK_NEXT=JSON.parse(nxt[1]);KRK_WARN=JSON.parse(war[1]);showReports();if($('imgw').open)showWarnings();const found=selected===null?0:H.findIndex((x,i)=>i>0&&x.t===selected);cur=found<0?0:found;
  /* The same spell in the new data: one in progress starts a little later each time. */
  if(sel)sel=found<0&&selected!==null?null:KRK_NEXT[op].find(e=>e.name===sel.name&&e.start<sel.end&&e.end>sel.start)||null;lw=0;populateWhen();draw();if(selected!==null&&found<0)keep();krkLastRefresh=Date.now();clearTimeout(krkTimer);krkTimer=setTimeout(krkExpire,600000);
 }catch(e){
  krkExpire();
 } finally{krkRefreshing=false}
}
function krkExpire(){if(Date.now()-krkLastRefresh>=599000){const message=document.documentElement.lang==='en'?'Weather data unavailable':'Brak aktualnych danych o pogodzie';H.forEach(x=>{x.model={dep:{level:null,message},arr:{level:null,message}};x.c=cond([null,null,[],null,null,null,null,null]);x.dep=ev([null,['missing'],null]);x.arr=ev([null,['missing'],null]);x.sc=[]});KRK_OBS=null;KRK_NOW=null;KRK_NEXT={arr:[],dep:[]};sel=null;KRK_INSIGHTS={trend:null,cloudTrend:null,rvr:null,rvrMarker:null};draw()}}
let krkTimer=setTimeout(krkExpire,600000);window.krkRefreshWeather=krkRefreshWeather;setInterval(krkRefreshWeather,300000);document.addEventListener('visibilitychange',()=>{if(!document.hidden&&Date.now()-krkLastRefresh>=300000)krkRefreshWeather()});
`;
  html = patch(
    html,
    '}</script><!--zg-->',
    `${refreshCode}}</script><!--zg-->`,
  );

  html = patch(html, "const obs=n?hh:''", "const obs=n&&KRK_OBS||''");
  html = patch(
    html,
    locale === "pl"
      ? "x.src=='m'?'nieznane':'bez niskich'"
      : "x.src=='m'?'unknown':'no low clouds'",
    `c.cloudsKnown?'${cloudText[locale].free}':c.cloudCover!=null?${JSON.stringify(coverText[locale]).replaceAll('"', "'")}[c.cloudCover>=75?0:c.cloudCover>=15?1:2]:'${cloudText[locale].unknown}'`,
  );
  // The scene follows the selected period, just as in the supplied prototype.
  // Use the exact selected instant (including minutes from an existing link).
  html = patch(
    html,
    /\$\('c'\)\.setAttribute\('aria-label',`[^`]*`\);/,
    locale === "pl"
      ? "$('c').setAttribute('aria-label',n?'Pas startowy, aktualne warunki':`Pas startowy, prognoza na ${day(x)} ${hh}`);"
      : "$('c').setAttribute('aria-label',n?'Runway, current conditions':`Runway, forecast for ${day(x)} ${hh}`);",
  );
  return decorateClaudeDocument(html, locale, options);
}

type PageEvent = WeatherEvent & { when: string; say: string };
type HourLevels = { expected: number | null; possible: number | null; kind: Kind | null };
export type ClaudeDocumentOptions = {
  /** Ten-day chances, for spells after the 48-hour timeline. */
  days?: DayChances | null;
  requested?: boolean;
  initialAt?: string | null;
  operation?: "arrival" | "departure";
  path?: string;
  search?: string;
  alternate?: string;
  kind?: "home" | "index" | "guide" | "info" | "quality";
  gaId?: string;
  production?: boolean;
};
export function decorateClaudeDocument(
  template: string,
  locale: Locale,
  options: ClaudeDocumentOptions = {},
) {
  let html = addAppPromo(addPartnerContent(productAboutContent(template, options.path, locale), options.path, locale), options.path, locale);
  if (options.kind !== "home") {
    html = html.replace("</head>", '<style>header>div{height:56px;max-width:1280px;width:100%}header .lg{font:600 20px "Space Grotesk",Geist,Arial,sans-serif;letter-spacing:-.03em}header .lg i{color:#d3dfeb}@media(min-width:900px){header>div{height:72px}header .lg{font-size:23px}}</style></head>');
  }
  if (options.kind === "home") {
    const title = locale === "pl"
      ? "Mgła i pogoda na lotnisku Kraków-Balice dziś i jutro | KRK.flights"
      : "Kraków Airport fog and weather today and tomorrow | KRK.flights";
    const description = locale === "pl"
      ? "Sprawdź aktualną widzialność i prognozę pogody na lotnisku Kraków-Balice dla wybranej godziny."
      : "Check current visibility and the weather forecast at Kraków Airport for your selected time.";
    html = html.replace(/<title>[^<]*<\/title>/, `<title>${title}</title>`);
    html = /<meta name="description"/.test(html)
      ? html.replace(/<meta name="description" content="[^"]*"/, `<meta name="description" content="${description}"`)
      : html.replace("</head>", `<meta name="description" content="${description}"></head>`);
  }
  html = html.replace(
    /<link rel="stylesheet" href="https:\/\/fonts\.googleapis\.com[^>]+>/,
    '<style>@font-face{font-family:Geist;src:url(/claude-preview/fonts/GeistVF.woff) format("woff");font-weight:100 900;font-display:swap}@font-face{font-family:"Space Grotesk";src:url(/claude-preview/fonts/SpaceGrotesk-Variable.ttf) format("truetype");font-weight:300 700;font-display:swap}</style>',
  );
  html = html.replace(
    "<head>",
    `<head><meta name="google-adsense-account" content="ca-pub-2158235492134914"><script>window.dataLayer=window.dataLayer||[];window.gtag=function(){dataLayer.push(arguments)};gtag("consent","default",{analytics_storage:"denied",ad_storage:"denied",ad_user_data:"denied",ad_personalization:"denied"})</script>${partnerScriptTag}<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-2158235492134914" crossorigin="anonymous"></script><meta name="robots" content="noindex,nofollow"><base href="/claude-preview/">`,
  );
  const links: Record<string, string> = {
    "404.html": "/api/claude-preview?lang=pl",
    "404-en.html": "/api/claude-preview?lang=en",
    "nowa.html": "/api/claude-preview?lang=pl",
    "home.html": "/api/claude-preview?lang=en",
    "poradniki.html": "/pl/poradniki",
    "guides.html": "/en/guides",
    "metodologia.html": "/pl/metodologia",
    "methodology.html": "/en/methodology",
    "o-stronie.html": "/pl/o-stronie",
    "about.html": "/en/about",
    "prywatnosc.html": "/pl/prywatnosc",
    "privacy.html": "/en/privacy",
    "mgla-balice.html": "/pl/mgla-balice",
    "fog-at-krakow-airport.html": "/en/fog-at-krakow-airport",
    "opozniony-lot.html": "/pl/opozniony-lot",
    "delayed-flight.html": "/en/delayed-flight",
    "odwolany-lot.html": "/pl/odwolany-lot",
    "cancelled-flight.html": "/en/cancelled-flight",
    "przekierowany-lot.html": "/pl/przekierowany-lot",
    "diverted-flight.html": "/en/diverted-flight",
    "ile-wczesniej-na-lotnisku.html": "/pl/ile-wczesniej-na-lotnisku",
    "parking-balice.html": "/pl/parking-balice",
    "dojazd-balice.html": "/pl/dojazd-balice",
    "kiedy-mgla-balice.html": "/pl/kiedy-mgla-balice",
    "how-early-krakow-airport.html": "/en/how-early-krakow-airport",
    "krakow-airport-parking.html": "/en/krakow-airport-parking",
    "getting-to-krakow-airport.html": "/en/getting-to-krakow-airport",
    "fog-season-krakow-airport.html": "/en/fog-season-krakow-airport",
  };
  for (const route of claudeRoutes)
    if (route.kind !== "home") links[route.filename] = route.path;
  // Match complete filenames in one pass. Replacing short names first would
  // turn e.g. kiedy-mgla-balice.html into kiedy-/pl/mgla-balice.
  const filenamePattern = new RegExp(
    Object.keys(links)
      .sort((a, b) => b.length - a.length)
      .map((name) => name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
      .join("|"),
    "g",
  );
  html = html.replace(filenamePattern, (filename) => links[filename]);
  if (options.path)
    html = html
      .replace("<body>", `<body><a class="skip" href="#tresc">${locale === "pl" ? "Przejdź do treści" : "Skip to content"}</a>`)
      .replace("<main", '<main id="tresc" tabindex="-1"');
  if (options.path) {
    // The asset base points at /claude-preview/, so fragment-only links must
    // explicitly target the current page. Preserve its query (e.g. app source).
    const query = new URLSearchParams(options.search ?? "").toString();
    const destination = options.path + (query ? `?${query.replaceAll("&", "&amp;")}` : "");
    html = html.replace(/(<a\b[^>]*\bhref=)(["'])#([^"']+)\2/gi,
      (_, prefix: string, quote: string, fragment: string) => `${prefix}${quote}${destination}#${fragment}${quote}`);
  }
  const guidesUrl = locale === "pl" ? "/pl/poradniki" : "/en/guides";
  // "page" marks this very page, "true" a page that belongs to the section.
  const place = options.path === guidesUrl || options.kind === "guide" ? guidesUrl : options.path;
  if (place)
    html = html.replace(/<header\b[\s\S]*?<\/header>/, (header) =>
      header.replace(new RegExp(`(<nav\\b[^>]*>[\\s\\S]*?)<a\\b([^>]*href="${place}(?:\\?[^"]*)?")`), `$1<a aria-current="${place === options.path ? "page" : "true"}"$2`));
  const methodUrl = locale === "pl" ? "/pl/metodologia" : "/en/methodology";
  html = html.replace(/<footer\b[^>]*>[\s\S]*?<\/footer>/, (footer) => {
    if (footer.includes(`href="${guidesUrl}"`)) return footer;
    return footer.replace(
      `<a href="${methodUrl}">`,
      `<a href="${guidesUrl}">${locale === "pl" ? "Poradniki" : "Guides"}</a><a href="${methodUrl}">`,
    );
  });
  const privacy =
    options.path === "/pl/prywatnosc" || options.path === "/en/privacy";
  // This page has its own cookie settings. Google's script would add a second, floating button.
  if (privacy) html = html.replace(/<script async src="https:\/\/pagead2[^>]*><\/script>/, "");
  html = html.replace(
    /<!--zg-->[\s\S]*?<!--\/zg-->/g,
    privacy
      ? `<button type="button" data-cookie-settings class="bt">${locale === "pl" ? "Ustawienia plików cookie" : "Cookie preferences"}</button>`
      : "",
  );
  if (privacy) {
    const content =
      locale === "pl"
        ? "Jeśli korzystałeś wcześniej z przypomnień, dane subskrypcji mogły być zapisane w prywatnej bazie Redis. Wygasają po podróży. Zgodę na powiadomienia możesz cofnąć w ustawieniach przeglądarki; w sprawie danych napisz na hi@mateuszkozlowski.xyz."
        : "If you previously used reminders, your subscription may have been stored in a private Redis database. It expires after the trip. You can revoke browser notification permission in your browser settings and write to hi@mateuszkozlowski.xyz about your data.";
    html = html.replace(
      /<section id="s2">[\s\S]*?<\/section>/,
      `<section id="s2"><h2>${locale === "pl" ? "Wcześniejsze przypomnienia" : "Previous reminders"}</h2><p>${content}</p></section>`,
    );
  }
  html = html.replace('<script src="zgoda.js"></script>', "");
  html = html.replace(
    /<script>try\{var z=JSON\.parse\(localStorage\.getItem\('krk-zgoda'\)\);[\s\S]*?<\/script>/,
    "",
  );
  html = html.replace(
    "</body>",
    `<link rel="stylesheet" href="/claude-preview/consent-popup.css"><script src="/claude-preview/consent-popup.js?v=20261227-1" data-analytics="${options.production ? "on" : "off"}" data-ga-id="${options.gaId && /^G-[A-Z0-9]+$/.test(options.gaId) ? options.gaId : ""}"></script></body>`,
  );
  html = html.replace(/<aside class="ad"[^>]*>[\s\S]*?<\/aside>/g, "");
  html = html.replace(
    "</footer>",
    locale === "pl"
      ? '<p>Autor: <a href="https://mateuszkozlowski.xyz" rel="author">Mateusz Kozłowski</a></p></footer>'
      : '<p>Created by <a href="https://mateuszkozlowski.xyz" rel="author">Mateusz Kozłowski</a></p></footer>',
  );
  if (options.production)
    html = html
      .replaceAll("/api/claude-preview?lang=pl", "/pl")
      .replaceAll("/api/claude-preview?lang=en", "/en");
  if (options.production && options.path && options.alternate) {
    html = html.replace('<meta name="robots" content="noindex,nofollow">', "");
    const site = "https://www.krk.flights";
    const pl = locale === "pl" ? options.path : options.alternate;
    const en = locale === "en" ? options.path : options.alternate;
    const title = html.match(/<title>([^<]*)<\/title>/)?.[1] || "KRK.flights";
    const description =
      html.match(/<meta name="description" content="([^"]*)"/)?.[1] ||
      (locale === "pl"
        ? "Pogoda na lotnisku Kraków-Balice i poradniki dla pasażerów."
        : "Weather at Kraków Airport and guides for passengers.");
    if (!/<meta name="description"/.test(html))
      html = html.replace(
        "</head>",
        `<meta name="description" content="${description}"></head>`,
      );
    const shareUrl = new URL(site + options.path);
    const imageUrl = new URL("/api/og", site);
    imageUrl.searchParams.set("lang", locale);
    if (options.kind === "home" && options.initialAt) {
      shareUrl.searchParams.set("at", options.initialAt);
      shareUrl.searchParams.set("operation", options.operation ?? "arrival");
      imageUrl.searchParams.set("at", options.initialAt);
      imageUrl.searchParams.set("operation", options.operation ?? "arrival");
    }
    const attribute = (value: string) =>
      value.replace(/&/g, "&amp;").replace(/"/g, "&quot;");
    const meta = `<link rel="icon" href="/icon.svg"><link rel="manifest" href="/manifest.webmanifest"><link rel="canonical" href="${site}${options.path}"><link rel="alternate" hreflang="pl" href="${site}${pl}"><link rel="alternate" hreflang="en" href="${site}${en}"><link rel="alternate" hreflang="x-default" href="${site}${pl}"><meta property="og:type" content="${options.kind === "guide" ? "article" : "website"}"><meta property="og:title" content="${title}"><meta property="og:description" content="${description}"><meta property="og:url" content="${attribute(shareUrl.toString())}"><meta property="og:image" content="${attribute(imageUrl.toString())}"><meta name="twitter:card" content="summary_large_image">`;
    const schema =
      options.kind === "guide"
        ? {
            "@context": "https://schema.org",
            "@type": "Article",
            headline: title.replace(/\s*\|\s*KRK\.flights$/, ""),
            description,
            inLanguage: locale,
            mainEntityOfPage: site + options.path,
            ...(updatedPages[options.path]
              ? { dateModified: updatedPages[options.path] }
              : {}),
            author: {
              "@type": "Person",
              name: "Mateusz Kozłowski",
              url: "https://mateuszkozlowski.xyz",
            },
            publisher: { "@type": "Organization", name: "KRK.flights" },
          }
        : {
            "@context": "https://schema.org",
            "@type": "WebSite",
            name: "KRK.flights",
            url: site + options.path,
            inLanguage: locale,
          };
    const methodology = options.path === "/pl/metodologia" || options.path === "/en/methodology";
    const weatherCrumb = { name: locale === "pl" ? "Pogoda" : "Weather", item: site + `/${locale}` };
    const methodCrumb = { name: locale === "pl" ? "O prognozie" : "About the forecast", item: site + (locale === "pl" ? "/pl/metodologia" : "/en/methodology") };
    const trail = options.kind === "guide"
      ? [weatherCrumb, { name: locale === "pl" ? "Poradniki" : "Guides", item: site + (locale === "pl" ? "/pl/poradniki" : "/en/guides") }, { name: title.replace(/\s*\|\s*KRK\.flights$/, ""), item: site + options.path }]
      : options.kind === "quality"
        ? [weatherCrumb, methodCrumb, { name: locale === "pl" ? "Jakość" : "Accuracy", item: site + options.path }]
        : methodology ? [weatherCrumb, methodCrumb] : null;
    const breadcrumbs = trail && {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: trail.map((crumb, index) => ({ "@type": "ListItem", position: index + 1, ...crumb })),
    };
    html = html.replace(
      "</head>",
      `${meta}<script type="application/ld+json">${safeJson(schema)}</script>${breadcrumbs ? `<script type="application/ld+json">${safeJson(breadcrumbs)}</script>` : ""}</head>`,
    );
  }
  return html;
}
