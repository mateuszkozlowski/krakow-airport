import fog from "./artifacts/fog-climatology.json";
import type { Locale } from "./model";

// Keep the supplied page's layout; replace claims that cannot be reproduced
// with aggregate figures and a method derived from the archived reports.
export function verifiedGuideContent(html: string, path: string | undefined, locale: Locale) {
  const pl = locale === "pl";
  if (path === "/pl/poradniki" || path === "/en/guides") {
    html = html
      .replace("Policzone z&nbsp;11&nbsp;lat pomiarów na lotnisku.", "Na podstawie depesz z lat 2021–2025.")
      .replace("based on 11 years of airport measurements.", "based on airport reports from 2021–2025.")
      .replace("Co zmieni się 21 stycznia 2027 i&nbsp;przy jakiej mgle samoloty nadal nie wylądują.", "Jak system pomaga lądować i od czego zależą minima.")
      .replace("What changes on 21 January 2027, and when fog will still be too thick to land.", "How the system helps landings and what determines operating minima.");
  }
  if (path === "/pl/kiedy-mgla-balice" || path === "/en/fog-season-krakow-airport") {
    html = html.replace("</head>", '<style>@media(min-width:900px){.gd .hero>:not(.cv){width:min(100%,680px);max-width:680px;margin-left:auto;margin-right:auto}.gd .cols:not(:has(.toc)){display:block}.gd .cols:not(:has(.toc)) article{width:min(100%,680px);margin-inline:auto}}</style></head>');
    const months = pl
      ? ["Styczeń", "Luty", "Marzec", "Kwiecień", "Maj", "Czerwiec", "Lipiec", "Sierpień", "Wrzesień", "Październik", "Listopad", "Grudzień"]
      : ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
    const monthly = fog.cells.map((cells) => {
      const n = cells.reduce((sum, c) => sum + c.observations, 0);
      return cells.reduce((sum, c) => sum + c.fog, 0) / n;
    });

    const rows = fog.cells.map((cells, i) => {
      const total = cells.reduce((n, c) => n + c.observations, 0);
      const count = cells.reduce((n, c) => n + c.fog, 0);
      const percent = new Intl.NumberFormat(pl ? "pl-PL" : "en-GB", { maximumFractionDigits: 1 }).format(count / total * 100);
      const width = Math.round(monthly[i] * 100 / 20 * 100);
      return `<tr><th scope="row"><span class="fog-name">${months[i]}</span><button type="button" class="fog-month" data-month="${i}" aria-pressed="false" hidden>${months[i]}</button></th><td><span class="fog-track" aria-hidden="true"><i style="width:${width}%"></i></span><span class="fog-value">${percent}%</span></td></tr>`;
    }).join("");
    const times = Array.from({ length: 4 }, (_, i) => {
      const cells = fog.cells.map((month) => month[i]);
      const n = cells.reduce((sum, c) => sum + c.observations, 0);
      const count = cells.reduce((sum, c) => sum + c.fog, 0);
      const percent = new Intl.NumberFormat(pl ? "pl-PL" : "en-GB", { maximumFractionDigits: 1 }).format(count / n * 100);
      const width = Math.round(count / n * 100 / 20 * 100);
      return `<tr><th scope="row">${["00:00–05:59", "06:00–11:59", "12:00–17:59", "18:00–23:59"][i]}</th><td><span class="fog-track" aria-hidden="true"><i style="width:${width}%"></i></span><span class="fog-value">${percent}%</span></td></tr>`;
    }).join("");
    const stats = fog.cells.map((cells, i) => ({
      month: months[i],
      fog: cells.reduce((n, c) => n + c.fog, 0),
      observations: cells.reduce((n, c) => n + c.observations, 0),
    })).sort((a, b) => b.fog / b.observations - a.fog / a.observations);
    const peak = stats[0];
    const peakPercent = new Intl.NumberFormat(pl ? "pl-PL" : "en-GB", { maximumFractionDigits: 1 }).format(peak.fog / peak.observations * 100);
    const explanation = pl
      ? `<section id="co-przed-lotem"><h2>Co sprawdzić przed lotem?</h2><p>W analizowanym okresie najwyższy udział pomiarów z mgłą miał ${peak.month.toLocaleLowerCase("pl-PL")} (${peakPercent}%). To nie znaczy, że taka sama jest szansa mgły dla konkretnego lotu. Prognozę sprawdź bliżej podróży.</p><p>Jeśli zapowiada się mgła, sprawdź wiadomości od linii oraz tablicę lotniska. Pogoda może wpływać na loty różnie, dlatego sam wynik prognozy nie potwierdza opóźnienia.</p><p><a href="nowa.html">Sprawdź aktualną pogodę i prognozę dla Balic</a> · <a href="mgla-balice.html">Co zrobić, gdy zapowiada się mgła?</a></p></section>`
      : `<section id="before-your-flight"><h2>What should you check before your flight?</h2><p>In this sample, ${peak.month} had the highest share of fog reports (${peakPercent}%). This is not the chance of fog for an individual flight. Check the forecast closer to your trip.</p><p>If fog is forecast, check your airline’s messages and the airport board. Weather can affect flights differently, so a forecast alone does not confirm a delay.</p><p><a href="home.html">Check current weather and the Kraków Airport forecast</a> · <a href="fog-at-krakow-airport.html">What to do when fog is forecast</a></p></section>`;
    const lead = pl
      ? "Sprawdziłem depesze pogodowe z Balic z lat 2021–2025. Zobacz, jak często odnotowano mgłę w poszczególnych miesiącach i porach dnia."
      : "I checked airport weather reports from 2021–2025. See how often fog was reported by month and time of day.";
    const desc = pl
      ? "Mgła w Balicach według miesięcy i pór dnia. Analiza depesz METAR z lat 2021–2025."
      : "Fog at Kraków Airport by month and time of day, based on METAR reports from 2021–2025.";
    const article = pl
      ? `<section id="s0"><h2>W których miesiącach?</h2><p>Odsetek depesz z mgłą i widzialnością poniżej 1 km · skala do 20%. <span class="fog-hint" hidden>Wybierz miesiąc, aby zobaczyć pory dnia.</span></p><div class="tb"><table class="m fog-months"><thead><tr><th scope="col">Miesiąc</th><th scope="col">Udział pomiarów</th></tr></thead><tbody>${rows}</tbody></table></div></section><section id="s1"><h2>O jakiej porze?</h2><p id="fog-period" aria-live="polite">Wszystkie miesiące · czas w Krakowie · skala do 20%</p><button class="fog-reset" type="button" hidden>Wszystkie miesiące</button><div class="tb"><table class="m fog-hours"><thead><tr><th scope="col">Godzina</th><th scope="col">Udział pomiarów</th></tr></thead><tbody id="fog-hours">${times}</tbody></table></div></section><section id="s5"><h2>Skąd te liczby?</h2><p>Archiwum Iowa Environmental Mesonet zawiera ${fog.reports.toLocaleString("pl-PL")} depesz EPKK z okresu od 1 stycznia 2021 do 31 grudnia 2025 według czasu UTC. Zliczyłem depesze z kodem FG lub FZFG i widzialnością poniżej 1000 m; pominąłem depesze bez podanej widzialności. Każda depesza liczy się osobno, również raporty specjalne. Godziny i miesiące przeliczyłem na czas lokalny.</p><p>To udział historycznych pomiarów, nie prognoza mgły ani liczba opóźnionych lotów. Pomiary w obrębie jednej mgły nie są niezależne, a warunki różnią się między latami.</p><p><a href="https://mesonet.agron.iastate.edu/request/download.phtml?network=PL__ASOS">Archiwum METAR EPKK</a></p></section>`
      : `<section id="s0"><h2>Which months?</h2><p>Share of reports with fog and visibility below 1 km · scale to 20%. <span class="fog-hint" hidden>Select a month to see the times of day.</span></p><div class="tb"><table class="m fog-months"><thead><tr><th scope="col">Month</th><th scope="col">Share of reports</th></tr></thead><tbody>${rows}</tbody></table></div></section><section id="s1"><h2>What time?</h2><p id="fog-period" aria-live="polite">All months · Kraków local time · scale to 20%</p><button class="fog-reset" type="button" hidden>All months</button><div class="tb"><table class="m fog-hours"><thead><tr><th scope="col">Time</th><th scope="col">Share of reports</th></tr></thead><tbody id="fog-hours">${times}</tbody></table></div></section><section id="s5"><h2>About the data</h2><p>The Iowa Environmental Mesonet archive contains ${fog.reports.toLocaleString("en-GB")} EPKK reports from 1 January 2021 through 31 December 2025 UTC. I counted reports with FG or FZFG and visibility below 1,000 m, excluding reports without visibility. Each report, including special reports, counts separately. Months and hours use local time.</p><p>These are historical shares, not a fog forecast or a count of delayed flights. Reports during the same fog event are not independent, and conditions vary between years.</p><p><a href="https://mesonet.agron.iastate.edu/request/download.phtml?network=PL__ASOS">EPKK METAR archive</a></p></section>`;
    html = html.replace(/<meta name="description" content="[^"]*"/, `<meta name="description" content="${desc}"`)
      .replace(/<p class="lead">[\s\S]*?<\/p>/, `<p class="lead">${lead}</p>`)
      .replace(/<details class=['"]toc['"]>[\s\S]*?<\/details>/, "")
      .replace(/<article>[\s\S]*?<\/article>/, `<article>${article}${explanation}</article>`)
      .replace("</head>", '<style>article .fog-months,article .fog-hours{table-layout:fixed}article .fog-months th{width:32%}article .fog-month{font:inherit;color:inherit;background:none;border:0;text-align:left;padding:2px 6px;margin:-2px -6px;border-radius:6px;cursor:pointer}article .fog-month:hover,article .fog-month[aria-pressed=true]{color:#a7f1df;background:#7de7d41c}article .fog-month:focus-visible,article .fog-reset:focus-visible{outline:2px solid #7de7d4;outline-offset:3px}article .fog-months td,article .fog-hours td{display:flex;align-items:center;gap:14px}article .fog-track{flex:1;height:6px;border-radius:4px;background:#d5e8f520;overflow:hidden}article .fog-track i{display:block;height:100%;background:#7de7d4;border-radius:4px}article .fog-value{min-width:50px;text-align:right;font-variant-numeric:tabular-nums}article .fog-reset{font:inherit;color:#a7f1df;background:none;border:0;padding:6px 0;cursor:pointer}article .fog-hours td{text-align:right;font-variant-numeric:tabular-nums}@media(max-width:599px){article .fog-months tr,article .fog-hours tr{display:grid;grid-template-columns:108px 1fr;align-items:center;gap:14px;padding:10px 0}article .fog-months th,article .fog-hours th{grid-column:auto;padding:0}article .fog-months td,article .fog-hours td{display:flex;padding:0;justify-content:flex-end}article .fog-months td::before,article .fog-hours td::before{display:none}article .fog-months td span,article .fog-hours td span{padding:0}}</style></head>')
      .replace("</body>", `<script>(()=>{const cells=${JSON.stringify(fog.cells)},months=${JSON.stringify(months)},pl=${pl};const buttons=[...document.querySelectorAll('.fog-month')],reset=document.querySelector('.fog-reset'),period=document.getElementById('fog-period'),body=document.getElementById('fog-hours');if(!buttons.length||!reset||!period||!body)return;document.querySelector('.fog-hint').hidden=false;buttons.forEach(b=>{b.hidden=false;b.previousElementSibling.hidden=true});const fmt=new Intl.NumberFormat(pl?'pl-PL':'en-GB',{maximumFractionDigits:1}),hours=['00:00–05:59','06:00–11:59','12:00–17:59','18:00–23:59'];function show(index){const selected=index===null?hours.map((_,h)=>cells.reduce((a,m)=>({fog:a.fog+m[h].fog,observations:a.observations+m[h].observations}),{fog:0,observations:0})):cells[index];body.innerHTML=selected.map((c,i)=>'<tr><th scope="row">'+hours[i]+'</th><td><span class="fog-track" aria-hidden="true"><i style="width:'+Math.round(c.fog/c.observations*100/20*100)+'%"></i></span><span class="fog-value">'+fmt.format(c.fog/c.observations*100)+'%</span></td></tr>').join('');buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===index)));period.textContent=(index===null?(pl?'Wszystkie miesiące':'All months'):months[index])+(pl?' · czas w Krakowie · skala do 20%':' · Kraków local time · scale to 20%');reset.hidden=index===null}buttons.forEach((b,i)=>b.addEventListener('click',()=>show(i)));reset.addEventListener('click',()=>show(null))})();</script></body>`)
      .replace(/ · (?:Sprawdzono|Checked|Reviewed)[^<·]*/, "");
  }
  if (path === "/pl/ils-balice" || path === "/en/ils-krakow-airport") {
    const lead = pl ? "ILS pomaga załogom podejść do lądowania przy ograniczonej widzialności. O tym, czy samolot wyląduje, decydują także warunki, wyposażenie i uprawnienia załogi." : "ILS helps crews approach the runway in poor visibility. Conditions, aircraft equipment and crew qualifications also matter.";
    const desc = pl ? "Jak ILS pomaga przy lądowaniu we mgle i od czego zależą minima lotnicze w Balicach." : "How ILS helps aircraft land in fog and what determines operating minima at Kraków Airport.";
    const body = pl
      ? '<section id="s0"><h2>Jak działa ILS?</h2><p>System prowadzi samolot w kierunku pasa i pomaga załodze utrzymać właściwą ścieżkę podejścia. Wyższa kategoria może umożliwić podejście w trudniejszych warunkach, ale nie gwarantuje lądowania.</p></section><section id="s1"><h2>Co decyduje o lądowaniu?</h2><p>Liczą się między innymi widzialność wzdłuż pasa (RVR), podstawa chmur, wyposażenie samolotu, uprawnienia załogi i obowiązujące procedury. Ogólna widzialność z depeszy METAR nie jest tym samym co RVR.</p></section><section id="s2"><h2>Co wiadomo o Balicach?</h2><p>PAŻP poinformowała o uruchomieniu nowego systemu ILS/DME w październiku 2026. Aktualną kategorię, termin zmian i obowiązujące minima sprawdź w komunikatach instytucji lotniczych.</p><p><a href="https://www.pansa.pl/nowy-system-ils-dme-krw-w-porcie-lotniczym-krakow-rozpoczal-prace-operacyjna/">Komunikat PAŻP o systemie w Krakowie</a></p></section>'
      : '<section id="s0"><h2>How does ILS work?</h2><p>ILS guides the aircraft towards the runway and helps the crew follow the approach path. A higher category can allow approaches in more difficult conditions, but does not guarantee a landing.</p></section><section id="s1"><h2>What determines a landing?</h2><p>Runway visual range (RVR), cloud base, aircraft equipment, crew qualifications and applicable procedures all matter. General METAR visibility is not the same as RVR.</p></section><section id="s2"><h2>What about Kraków?</h2><p>PAŻP announced the operational launch of a new ILS/DME system in October 2026. Check aviation authorities for the current category, any changes and applicable minima.</p><p><a href="https://www.pansa.pl/nowy-system-ils-dme-krw-w-porcie-lotniczym-krakow-rozpoczal-prace-operacyjna/">PAŻP announcement about Kraków</a></p></section>';
    html = html.replace(/<meta name="description" content="[^"]*"/, `<meta name="description" content="${desc}"`)
      .replace(/<p class="lead">[\s\S]*?<\/p>/, `<p class="lead">${lead}</p>`)
      .replace(/<details class=['"]toc['"]>[\s\S]*?<\/details>/, "")
      .replace(/<article>[\s\S]*?<\/article>/, `<article>${body}</article>`)
      .replace(/ · (?:Sprawdzono|Checked|Reviewed)[^<·]*/, "");
  }
  if (path === "/pl/mgla-balice" || path === "/en/fog-at-krakow-airport") {
    html = html.replace(/<figure class="gf gw">[\s\S]*?<\/figure>/, "")
      .replace(/<section id="ils">[\s\S]*?<\/section>/, pl
        ? '<section id="ils"><h2>Jak pomaga ILS?</h2><p>ILS wspiera podejście do lądowania przy ograniczonej widzialności. Możliwość lądowania zależy też od warunków na pasie, samolotu, uprawnień załogi i obowiązujących procedur.</p><p><a href="ils-balice.html">Jak działa ILS w Balicach?</a></p></section>'
        : '<section id="ils"><h2>How does ILS help?</h2><p>ILS supports approaches in poor visibility. Landing also depends on runway conditions, the aircraft, crew qualifications and applicable procedures.</p><p><a href="ils-krakow-airport.html">How does ILS work at Kraków?</a></p></section>');
  }
  return html;
}
