import { claudeRoutes } from "../claude-routes";
import { currentView } from "./current-view";
import { verifiedGuideContent } from "./verified-guides";
import { productAboutContent } from "./product-about";
import { shareForecastPeriod } from "./forecast";
import { passengerOutlook, visibilityText } from "./presentation";
import type { Assessment, Conditions, Locale, Snapshot } from "./model";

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
function conditions(c: Conditions | null | undefined) {
  const runway = c?.rvr?.reduce(
    (best, item) => (!best || item.min < best.min ? item : best),
    c.rvr[0],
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
  ];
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
      conditions(dep.conditions),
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
      conditions(p?.conditions),
      (p?.scenarios ?? []).map((s) => [
        s.kind,
        s.probability,
        conditions(s.conditions),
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
      conditions(p?.conditions),
      (p?.scenarios ?? []).map((s) => [
        s.kind,
        s.probability,
        conditions(s.conditions),
        assessment(s.departure),
        assessment(s.arrival),
      ]),
    ]);
    results.splice(index, 0, {
      dep: passengerOutlook(p, "departure", locale),
      arr: passengerOutlook(p, "arrival", locale),
    });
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
  const initialOp = options.operation === "arrival" ? "arr" : "dep";
  const initialOutlook = results[initial][initialOp];
  const initialMessage = initialOutlook.message;
  const initialConditions = initial
    ? shareForecastPeriod(snapshot, new Date(selectedMs).toISOString(), now)
        ?.conditions
    : dep.conditions;
  const v = visibilityText(initialConditions?.visibility ?? null, locale);
  const ceiling =
    initialConditions?.ceiling == null
      ? locale === "pl"
        ? "nieznane"
        : "unknown"
      : `${Math.round((initialConditions.ceiling * 0.3048) / 10) * 10} m`;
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
      ([label, value]) =>
        `<div><dt>${label}</dt><dd class="v">${value}</dd></div>`,
    )
    .join("");
  html = html
    .replace(
      '<p class="hd" id="h"></p>',
      `<p class="hd" id="h"${initialOutlook.tone === "visibility" ? ' style="--t:var(--t1)"' : ""}>${initialMessage}</p>`,
    )
    .replace(
      '<p class="why" id="why"></p>',
      initialOutlook.tone === "visibility"
        ? `<p class="why" id="why"><b>${locale === "pl" ? "Wstępna prognoza" : "Early forecast"}</b> ${locale === "pl" ? "Brak danych o wysokości chmur." : "Cloud height unavailable."}</p>`
        : '<p class="why" id="why"></p>',
    )
    .replace(
      '<dl class="dt" id="dt"></dl>',
      `<dl class="dt" id="dt">${cells}</dl>`,
    );
  // Preserve the submitted HTML and its visual code on disk; replace only the
  // prototype's hard-coded data at response time with the application's model.
  html = html.replace(
    /const D=\[[^\n]*;\n/,
    `const D=${safeJson(data)};\nconst KRK_RESULTS=${safeJson(results)};\nconst KRK_INITIAL=${safeJson({ index: initial, op: initialOp })};\nlet KRK_OBS=${safeJson(dep.fresh && dep.observedAt ? new Intl.DateTimeFormat(locale === "pl" ? "pl-PL" : "en-GB", { timeZone: "Europe/Warsaw", hour: "2-digit", minute: "2-digit" }).format(new Date(dep.observedAt)) : null)};\n`,
  );
  html = html.replace(
    "let op='dep',cur=0,sc=null,flip=false;",
    "H.forEach((x,i)=>x.model=KRK_RESULTS[i]);\nlet op='dep',cur=0,sc=null,flip=false;",
  );
  html = html.replace(
    "const cond=([v,c,wx,dir,sp,g,T])",
    "const cond=([v,c,wx,dir,sp,g,T,rr,rrq])",
  );
  html = html.replace(
    "temperature:T,rvr:null",
    "temperature:T,rvr:rr,rvrQualifier:rrq",
  );
  html = html.replace(
    "ev=([level,reasons,cross])=>({level,reasons,cross})",
    "ev=([level,reasons,cross,basis])=>({level,reasons,cross,basis})",
  );
  const originalVisibility =
    locale === "pl"
      ? "if(/visib|rvr/i.test(r)){const f=seen(c).find(w=>obs.test(w));return`${f?W.name(f):'Widzialność'} ${W.km(c.visibility)}`}"
      : "if(/visib|rvr/i.test(r)){const f=seen(c).find(w=>obs.test(w));return`${f?W.name(f):'Visibility'} ${W.km(c.visibility)}`}";
  const runwayLabel =
    locale === "pl" ? "Widzialność wzdłuż pasa" : "Runway visibility";
  const unknownLabel =
    locale === "pl" ? "Słaba widzialność" : "Poor visibility";
  const less = locale === "pl" ? "poniżej " : "below ";
  const more = locale === "pl" ? "powyżej " : "above ";
  const normalLabel = locale === "pl" ? "Widzialność" : "Visibility";
  html = html.replace(
    originalVisibility,
    `if(/visib|rvr/i.test(r)){const along=e.basis==='rvr',v=along?c.rvr:c.visibility;if(v==null)return ${safeJson(unknownLabel)};const f=seen(c).find(w=>obs.test(w)),label=along?${safeJson(runwayLabel)}:f?W.name(f):${safeJson(normalLabel)},bound=along&&c.rvrQualifier==='M'?${safeJson(less)}:along&&c.rvrQualifier==='P'?${safeJson(more)}:'';const unit=v>=1000?(Math.round(v/100)/10).toLocaleString(document.documentElement.lang)+'\u00a0km':v+'\u00a0m';return label+' '+bound+(bound?unit:W.km(v))}`,
  );
  html = html.replace(
    "h:q.getHours(),d:q.getDate()",
    "h:q.getHours(),hm:q.getHours()+':'+String(q.getMinutes()).padStart(2,'0'),d:q.getDate()",
  );
  html = html
    .replace("hh=x.h+':00'", "hh=x.hm")
    .replace("H[cur].h+':00'", "H[cur].hm")
    .replaceAll("${day(x)} ${x.h}:00", "${day(x)} ${x.hm}");
  html = html.replace(
    /const keep=\(\)=>\{try\{history\.replaceState[\s\S]*?catch\{\}\},pick=/,
    "const keep=()=>{try{document.getElementById('krk-invalid-time')?.remove();const u=new URL(location.href);u.hash='';if(cur)u.searchParams.set('at',new Date(H[cur].t).toISOString());else u.searchParams.delete('at');u.searchParams.set('operation',op==='arr'?'arrival':'departure');history.replaceState(null,'',u)}catch{}},pick=",
  );
  html = html.replace(
    "op=h.startsWith('przylot')?'arr':'dep';cur=m?Math.min(N-1,+m[1]):0;",
    "op=h?h.startsWith('przylot')?'arr':'dep':KRK_INITIAL.op;cur=m?Math.min(N-1,+m[1]):h?0:KRK_INITIAL.index;",
  );
  html = html.replace(
    "e.currentTarget.hash=location.hash",
    "e.currentTarget.search=location.search;e.currentTarget.hash=location.hash",
  );

  html = html.replace("function rate(x){", "function rawRate(x){");
  html = html.replace(
    "const RT=",
    "function rate(x){const r=rawRate(x),model=x.model[op];if(r.l!==model.level){r.m=null;r.s=null}return {...r,l:model.level}}\nconst RT=",
  );
  html = html.replace("hd=HEAD(r.l)", "hd=x.model[op].message");
  html = html.replace(
    "$('h').style.setProperty('--t',`var(--t${r.l??0})`)",
    "$('h').style.setProperty('--t',`var(--t${x.model[op].tone==='visibility'?1:r.l??0})`)",
  );
  // Keep the text and timeline usable if WebGL is unavailable or lost.
  html = html.replace(
    "try{sc=new Scena($('c'))}catch(e){console.error(e);sc=null}",
    "try{sc=new Scena($('c'))}catch(e){console.error(e);sc=null}if(!sc?.ok)$('c').style.visibility='hidden';$('c').addEventListener('webglcontextlost',()=>{if(sc)sc.ok=false;$('c').style.visibility='hidden';$('m1').hidden=true});",
  );
  html = html.replace(
    "function why(x,r){const b=cause(x.c,x[op]);",
    locale === "pl"
      ? "function why(x,r){if(r.l==null&&x.c.visibility!=null&&!r.m)return x.src==='m'&&op==='arr'&&x.c.ceiling==null?'Brak danych o wysokości chmur.':'';const b=cause(x.c,x[op]);"
      : "function why(x,r){if(r.l==null&&x.c.visibility!=null&&!r.m)return x.src==='m'&&op==='arr'&&x.c.ceiling==null?'Cloud height unavailable.':'';const b=cause(x.c,x[op]);",
  );
  html = html.replace("if(r.l==null&&op=='arr'&&x.c.ceiling==null)", "if(r.l==null&&op=='arr'&&x.c.ceiling==null&&!r.m)");
  // Refresh only the prototype's data; the supplied DOM, CSS and scene stay intact.
  html = html.replace(
    ",W=Grafika,N=D.length,DAY=",
    ",W=Grafika;let N=D.length;const DAY=",
  );
  html = html.replace("},N=D.length,DAY=", "};let N=D.length;const DAY=");
  html = html.replace(
    /^\$\('when'\)\.innerHTML=.*$/m,
    (line) => `function populateWhen(){${line}}populateWhen();`,
  );
  const refreshCode = String.raw`
let krkLastRefresh=Date.now(),krkRefreshing=false;
async function krkRefreshWeather(){
 if(document.hidden||krkRefreshing)return;krkRefreshing=true;
 try{
  const u=new URL('/api/claude-preview',location.origin);u.searchParams.set('lang',document.documentElement.lang==='en'?'en':'pl');u.searchParams.set('operation',op==='arr'?'arrival':'departure');if(cur)u.searchParams.set('at',new Date(H[cur].t).toISOString());
  const response=await fetch(u,{cache:'no-store',signal:AbortSignal.timeout(15000)});if(!response.ok)throw Error('weather');const body=await response.text();
  const raw=body.match(/^const D=([^\n]*);$/m),res=body.match(/^const KRK_RESULTS=([^\n]*);$/m),obs=body.match(/^let KRK_OBS=([^\n]*);$/m);if(!raw||!res||!obs)throw Error('weather');
  const rows=JSON.parse(raw[1]),scores=JSON.parse(res[1]);if(!Array.isArray(rows)||rows.length!==scores.length||rows.length<1)throw Error('weather');
  const selected=cur?H[cur].t:null;const next=rows.map(([t,src,ens,d,a,c,sc],i)=>{const q=new Date(new Date(t).toLocaleString('en-US',{timeZone:'Europe/Warsaw'}));return{t,src,ens,h:q.getHours(),hm:q.getHours()+':'+String(q.getMinutes()).padStart(2,'0'),d:q.getDate(),w:q.getDay(),c:cond(c),dep:ev(d),arr:ev(a),sc:sc.map(([k,p,c,d,a])=>({k,p,c:cond(c),dep:ev(d),arr:ev(a)})),model:scores[i]}});
  H.splice(0,H.length,...next);N=H.length;KRK_OBS=JSON.parse(obs[1]);const found=selected===null?0:H.findIndex((x,i)=>i>0&&x.t===selected);cur=found<0?0:found;
  HS.innerHTML=H.map((x,i)=>'<i style="--i:'+i+'"></i>').join('');lw=0;populateWhen();draw();if(selected!==null&&found<0)keep();krkLastRefresh=Date.now();
 }catch(e){
  if(Date.now()-krkLastRefresh>=600000){const message=document.documentElement.lang==='en'?'Weather data unavailable':'Brak aktualnych danych o pogodzie';H.forEach(x=>{x.model={dep:{level:null,message},arr:{level:null,message}};x.c=cond([null,null,[],null,null,null,null,null]);x.dep=ev([null,['missing'],null]);x.arr=ev([null,['missing'],null]);x.sc=[]});KRK_OBS=null;draw()}
 }finally{krkRefreshing=false}
}
window.krkRefreshWeather=krkRefreshWeather;setInterval(krkRefreshWeather,300000);document.addEventListener('visibilitychange',()=>{if(!document.hidden&&Date.now()-krkLastRefresh>=300000)krkRefreshWeather()});
`;
  html = html.replace(
    '}</script><script src="zgoda.js">',
    `${refreshCode}}</script><script src="zgoda.js">`,
  );

  html = html.replace(
    "n?`Pomiar z ${hh}`",
    "n?(KRK_OBS ? `Pomiar z ${KRK_OBS}` : '')",
  );
  html = html.replace(
    "n?`Measured at ${hh}`",
    "n?(KRK_OBS ? `Measured at ${KRK_OBS}` : '')",
  );
  html = html.replace("x.src=='m'?'nieznane':'bez niskich'", "'nieznane'");
  html = html.replace("x.src=='m'?'unknown':'no low clouds'", "'unknown'");
  html = html.replace(
    "r.l==1?(wxn(x.c)[0]||'Bez mgły i burzy')+'.':why(x,r)",
    "why(x,r)",
  );
  html = html.replace(
    "r.l==1?(wxn(x.c)[0]||'No fog or thunderstorms')+'.':why(x,r)",
    "why(x,r)",
  );
  // The scene follows the selected period, just as in the supplied prototype.
  // Use the exact selected instant (including minutes from an existing link).
  html = html.replace("sc?.set(x.c,x.t+(n?0:18e5))", "sc?.set(x.c,x.t)");
  // The line is a general-visibility marker, not a runway visual-range reading.
  html = html.replace(
    "if(marks(x.c)){",
    "if(($('m1').hidden=true,(x.c.rvr==null||x.c.visibility!=null&&x.c.rvr>=x.c.visibility)&&marks(x.c))){",
  );
  html = html.replace(
    /\$\('c'\)\.setAttribute\('aria-label',`[^`]*`\);/,
    locale === "pl"
      ? "$('c').setAttribute('aria-label',n?'Pas startowy, aktualne warunki':`Pas startowy, prognoza na ${day(x)} ${hh}`);"
      : "$('c').setAttribute('aria-label',n?'Runway, current conditions':`Runway, forecast for ${day(x)} ${hh}`);",
  );
  return decorateClaudeDocument(html, locale, options);
}

export type ClaudeDocumentOptions = {
  requested?: boolean;
  initialAt?: string | null;
  operation?: "arrival" | "departure";
  path?: string;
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
  let html = productAboutContent(verifiedGuideContent(template, options.path, locale), options.path, locale);
  if (options.kind === "home") {
    const title = locale === "pl"
      ? "Mgła i pogoda na lotnisku Kraków-Balice | KRK.flights"
      : "Kraków Airport fog and weather forecast | KRK.flights";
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
    '<head><meta name="robots" content="noindex,nofollow"><base href="/claude-preview/">',
  );
  const links: Record<string, string> = {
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
  const privacy =
    options.path === "/pl/prywatnosc" || options.path === "/en/privacy";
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
        : "If you previously used reminders, subscription data may have been stored in a private Redis database. They expire after the trip. You can revoke browser notification permission in your browser settings and contact hi@mateuszkozlowski.xyz about your data.";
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
    `<link rel="stylesheet" href="/claude-preview/consent-popup.css"><script src="/claude-preview/consent-popup.js" data-analytics="${options.production ? "on" : "off"}" data-ga-id="${options.gaId && /^G-[A-Z0-9]+$/.test(options.gaId) ? options.gaId : ""}"></script></body>`,
  );
  html = html.replace(/<aside class="ad"[^>]*>[\s\S]*?<\/aside>/g, "");
  html = html.replace(
    "</footer>",
    locale === "pl"
      ? '<p>Autor: <a href="https://mateuszkozlowski.xyz" rel="author">Mateusz Kozłowski</a></p></footer>'
      : '<p>Created by <a href="https://mateuszkozlowski.xyz" rel="author">Mateusz Kozłowski</a></p></footer>',
  );
  if (options.production && options.path && options.alternate) {
    html = html.replace('<meta name="robots" content="noindex,nofollow">', "");
    html = html
      .replaceAll("/api/claude-preview?lang=pl", "/pl")
      .replaceAll("/api/claude-preview?lang=en", "/en");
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
      shareUrl.searchParams.set("operation", options.operation ?? "departure");
      imageUrl.searchParams.set("at", options.initialAt);
      imageUrl.searchParams.set("operation", options.operation ?? "departure");
    }
    const attribute = (value: string) =>
      value.replace(/&/g, "&amp;").replace(/"/g, "&quot;");
    const meta = `<link rel="icon" href="/icon.svg"><link rel="manifest" href="/manifest.webmanifest"><link rel="canonical" href="${site}${options.path}"><link rel="alternate" hreflang="pl-PL" href="${site}${pl}"><link rel="alternate" hreflang="en-GB" href="${site}${en}"><link rel="alternate" hreflang="x-default" href="${site}${pl}"><meta property="og:type" content="${options.kind === "guide" ? "article" : "website"}"><meta property="og:title" content="${title}"><meta property="og:description" content="${description}"><meta property="og:url" content="${attribute(shareUrl.toString())}"><meta property="og:image" content="${attribute(imageUrl.toString())}"><meta name="twitter:card" content="summary_large_image">`;
    const schema =
      options.kind === "guide"
        ? {
            "@context": "https://schema.org",
            "@type": "Article",
            headline: title.replace(/\s*\|\s*KRK\.flights$/, ""),
            description,
            inLanguage: locale,
            mainEntityOfPage: site + options.path,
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
    const breadcrumbs =
      options.kind === "guide"
        ? {
            "@context": "https://schema.org",
            "@type": "BreadcrumbList",
            itemListElement: [
              {
                "@type": "ListItem",
                position: 1,
                name: "KRK.flights",
                item: site + `/${locale}`,
              },
              {
                "@type": "ListItem",
                position: 2,
                name: locale === "pl" ? "Poradniki" : "Guides",
                item: site + (locale === "pl" ? "/pl/poradniki" : "/en/guides"),
              },
              {
                "@type": "ListItem",
                position: 3,
                name: title.replace(/\s*\|\s*KRK\.flights$/, ""),
                item: site + options.path,
              },
            ],
          }
        : null;
    html = html.replace(
      "</head>",
      `${meta}<script type="application/ld+json">${safeJson(schema)}</script>${breadcrumbs ? `<script type="application/ld+json">${safeJson(breadcrumbs)}</script>` : ""}</head>`,
    );
  }
  return html;
}
