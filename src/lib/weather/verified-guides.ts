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
    const months = pl
      ? ["Styczeń", "Luty", "Marzec", "Kwiecień", "Maj", "Czerwiec", "Lipiec", "Sierpień", "Wrzesień", "Październik", "Listopad", "Grudzień"]
      : ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
    const rows = fog.cells.map((cells, i) => {
      const total = cells.reduce((n, c) => n + c.observations, 0);
      const count = cells.reduce((n, c) => n + c.fog, 0);
      const percent = new Intl.NumberFormat(pl ? "pl-PL" : "en-GB", { maximumFractionDigits: 1 }).format(count / total * 100);
      return `<tr><th scope="row">${months[i]}</th><td>${percent}%</td></tr>`;
    }).join("");
    const times = Array.from({ length: 4 }, (_, i) => {
      const cells = fog.cells.map((month) => month[i]);
      const n = cells.reduce((sum, c) => sum + c.observations, 0);
      const count = cells.reduce((sum, c) => sum + c.fog, 0);
      const percent = new Intl.NumberFormat(pl ? "pl-PL" : "en-GB", { maximumFractionDigits: 1 }).format(count / n * 100);
      return `<tr><th scope="row">${["00:00–05:59", "06:00–11:59", "12:00–17:59", "18:00–23:59"][i]}</th><td>${percent}%</td></tr>`;
    }).join("");
    const lead = pl
      ? "Sprawdziłem depesze pogodowe z Balic z lat 2021–2025. Zobacz, jak często odnotowano mgłę w poszczególnych miesiącach i porach dnia."
      : "I checked airport weather reports from 2021–2025. See how often fog was reported by month and time of day.";
    const desc = pl
      ? "Mgła w Balicach według miesięcy i pór dnia. Analiza depesz METAR z lat 2021–2025."
      : "Fog at Kraków Airport by month and time of day, based on METAR reports from 2021–2025.";
    const article = pl
      ? `<section id="s0"><h2>W których miesiącach?</h2><p>Odsetek depesz z mgłą i widzialnością poniżej 1 km.</p><div class="tb"><table class="m"><thead><tr><th scope="col">Miesiąc</th><th scope="col">Udział pomiarów</th></tr></thead><tbody>${rows}</tbody></table></div></section><section id="s1"><h2>O jakiej porze?</h2><p>Wszystkie miesiące razem, czas lokalny w Krakowie.</p><div class="tb"><table class="m"><thead><tr><th scope="col">Godzina</th><th scope="col">Udział pomiarów</th></tr></thead><tbody>${times}</tbody></table></div></section><section id="s5"><h2>Skąd te liczby?</h2><p>Archiwum Iowa Environmental Mesonet zawiera ${fog.reports.toLocaleString("pl-PL")} depesz EPKK z okresu od 1 stycznia 2021 do 31 grudnia 2025 według czasu UTC. Zliczyłem depesze z kodem FG lub FZFG i widzialnością poniżej 1000 m; pominąłem depesze bez podanej widzialności. Każda depesza liczy się osobno, również raporty specjalne. Godziny i miesiące przeliczyłem na czas lokalny.</p><p>To udział historycznych pomiarów, nie prognoza mgły ani liczba opóźnionych lotów. Pomiary w obrębie jednej mgły nie są niezależne, a warunki różnią się między latami.</p><p><a href="https://mesonet.agron.iastate.edu/request/download.phtml?network=PL__ASOS">Archiwum METAR EPKK</a></p></section>`
      : `<section id="s0"><h2>Which months?</h2><p>Share of reports with fog and visibility below 1 km.</p><div class="tb"><table class="m"><thead><tr><th scope="col">Month</th><th scope="col">Share of reports</th></tr></thead><tbody>${rows}</tbody></table></div></section><section id="s1"><h2>What time?</h2><p>All months combined, local Kraków time.</p><div class="tb"><table class="m"><thead><tr><th scope="col">Time</th><th scope="col">Share of reports</th></tr></thead><tbody>${times}</tbody></table></div></section><section id="s5"><h2>About the data</h2><p>The Iowa Environmental Mesonet archive contains ${fog.reports.toLocaleString("en-GB")} EPKK reports from 1 January 2021 through 31 December 2025 UTC. I counted reports with FG or FZFG and visibility below 1,000 m, excluding reports without visibility. Each report, including special reports, counts separately. Months and hours use local time.</p><p>These are historical shares, not a fog forecast or a count of delayed flights. Reports during the same fog event are not independent, and conditions vary between years.</p><p><a href="https://mesonet.agron.iastate.edu/request/download.phtml?network=PL__ASOS">EPKK METAR archive</a></p></section>`;
    html = html.replace(/<meta name="description" content="[^"]*"/, `<meta name="description" content="${desc}"`)
      .replace(/<p class="lead">[\s\S]*?<\/p>/, `<p class="lead">${lead}</p>`)
      .replace(/<details class=['"]toc['"]>[\s\S]*?<\/details>/, "")
      .replace(/<article>[\s\S]*?<\/article>/, `<article>${article}</article>`)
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
