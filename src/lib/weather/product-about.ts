import type { Locale } from "./model";

// Keep the supplied layout and navigation, while explaining the product in
// terms useful to passengers and people interested in working together.
export function productAboutContent(html: string, path: string | undefined, locale: Locale) {
  if (path !== "/pl/o-stronie" && path !== "/en/about") return html;

  const pl = locale === "pl";
  const title = pl ? "O KRK.flights | Pogoda na lotnisku w Balicach" : "About KRK.flights | Kraków Airport weather";
  const description = pl
    ? "Poznaj KRK.flights: skąd pochodzą dane o pogodzie w Balicach, jak sprawdzam jakość prognoz i kto tworzy stronę."
    : "Learn about KRK.flights, its Kraków Airport weather data, forecast evaluation and creator.";
  const lead = pl
    ? "Cześć, jestem Mateusz Kozłowski. Stworzyłem KRK.flights, żeby łatwiej sprawdzić pogodę na lotnisku przed podróżą."
    : "Hi, I’m Mateusz Kozłowski. I built KRK.flights to make it easier to check the weather at Kraków Airport before a trip.";
  const body = pl
    ? `<section id="s0"><h2>Pogoda na godzinę lotu</h2><p>Wybierz przylot lub odlot i godzinę podróży. Zobaczysz prognozę warunków na lotnisku oraz to, czy pogoda może utrudnić lot.</p><p>Obraz pasa pomaga wyobrazić sobie pogodę dla wybranej godziny. To ilustracja, nie obraz z kamery.</p></section>
<section id="dane"><h2>Skąd biorą się dane?</h2><p>Korzystam z lotniskowych obserwacji METAR i prognoz TAF. Dalsze godziny uzupełnia prognoza niemieckiej służby DWD dla Balic, a gdy jej brakuje, Open-Meteo. Pokazuję też ostrzeżenia IMGW. Gdy któregoś z pomiarów brakuje, strona nie zawsze może pokazać pełny obraz sytuacji.</p><p>Prognoza opisuje pogodę, a nie status konkretnego samolotu. Informacji o swoim locie szukaj u przewoźnika lub na tablicy lotniska.</p><p><a href="metodologia.html">Więcej o danych i prognozie</a></p></section>
<section id="jakosc"><h2>Sprawdzam prognozy</h2><p>Porównuję prognozy z późniejszymi obserwacjami z Balic. Wyniki i sposób ich liczenia są dostępne na stronie. Osobno sprawdzam eksperymentalny model mgły, który nie wpływa obecnie na ocenę pogody na stronie głównej.</p><p><a href="jakosc-prognozy.html">Zobacz jakość prognoz</a> · <a href="kiedy-mgla-balice.html">Kiedy w Balicach pojawia się mgła?</a></p></section>
<section id="media"><h2>W mediach</h2><p>Pierwszą wersję strony zrobiłem pod koniec 2024 roku. Kilka tygodni później opisał ją portal LoveKraków.</p><div class="wls"><a class="wl" href="https://lovekrakow.pl/przekierowane-loty-mgly-opoznienia-pasjonat-lotnictwa-stworzyl-system-przewidujacy-utrudnienia-na" target="_blank" rel="noopener"><span>LoveKraków, 15 stycznia 2025</span><svg viewBox="0 0 18 18" aria-hidden="true"><path d="M3 9h12M10 4l5 5-5 5"/></svg></a></div></section>
<section id="kontakt"><h2>Kontakt i współpraca</h2><p>Masz pytanie, pomysł albo znalazłeś błąd? Napisz do mnie: <a href="mailto:hi@mateuszkozlowski.xyz">hi@mateuszkozlowski.xyz</a>. Chętnie porozmawiam też o współpracy.</p><p>Więcej o mnie znajdziesz na <a href="https://mateuszkozlowski.xyz" target="_blank" rel="noopener">mateuszkozlowski.xyz</a>.</p></section>
<section id="reklamy"><h2>Linki partnerskie</h2><p>W części poradników znajdują się oznaczone linki partnerskie. Jeśli z nich skorzystasz, mogę otrzymać prowizję. Nie wpływają one na ocenę pogody ani opis praw pasażera.</p></section>`
    : `<section id="s0"><h2>Weather for your flight time</h2><p>Choose an arrival or departure time to see the airport weather forecast and whether conditions could affect flights.</p><p>The runway scene illustrates the weather for the selected hour. It is not a live camera image.</p></section>
<section id="data"><h2>Where does the data come from?</h2><p>I use airport METAR observations and TAF forecasts. The German weather service, DWD, fills in the later hours, with Open-Meteo as a backup. I also show official IMGW warnings. When measurements are missing, the site may not show the full picture.</p><p>The forecast describes the weather, not the status of an individual flight. For flight updates, check with your airline or the airport.</p><p><a href="methodology.html">More about the data and forecast</a></p></section>
<section id="quality"><h2>Checking the forecasts</h2><p>I compare forecasts with later observations from Kraków Airport. The results and their method are available on the site. I also test an experimental fog model separately; it does not currently affect the weather assessment on the home page.</p><p><a href="forecast-quality.html">See forecast quality</a> · <a href="fog-season-krakow-airport.html">When is it foggy in Kraków?</a></p></section>
<section id="media"><h2>In the media</h2><p>I built the first version in late 2024. A few weeks later, the local news site LoveKraków wrote about it.</p><div class="wls"><a class="wl" href="https://lovekrakow.pl/przekierowane-loty-mgly-opoznienia-pasjonat-lotnictwa-stworzyl-system-przewidujacy-utrudnienia-na" target="_blank" rel="noopener"><span>LoveKraków, 15 January 2025 (in Polish)</span><svg viewBox="0 0 18 18" aria-hidden="true"><path d="M3 9h12M10 4l5 5-5 5"/></svg></a></div></section>
<section id="contact"><h2>Contact and collaboration</h2><p>Have a question, an idea or found a mistake? Write to <a href="mailto:hi@mateuszkozlowski.xyz">hi@mateuszkozlowski.xyz</a>. I’m also happy to discuss working together.</p><p>Find out more about me at <a href="https://mateuszkozlowski.xyz" target="_blank" rel="noopener">mateuszkozlowski.xyz</a>.</p></section>
<section id="ads"><h2>Partner links</h2><p>Some guides contain labelled affiliate links. If you use them, I may earn a commission. They do not affect the weather assessment or the explanation of passenger rights.</p></section>`;

  return html
    .replace(/<title>[^<]*<\/title>/, `<title>${title}</title>`)
    .replace(/<meta name="description" content="[^"]*"/, `<meta name="description" content="${description}"`)
    .replace(/<h1>[^<]*<\/h1>/, `<h1>${pl ? "O KRK.flights" : "About KRK.flights"}</h1>`)
    .replace(/<p class="lead">[\s\S]*?<\/p>/, `<p class="lead">${lead}</p>`)
    .replace(/<article>[\s\S]*?<\/article>/, `<article>${body}</article>`);
}
