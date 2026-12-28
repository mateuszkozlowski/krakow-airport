import type { Locale } from "./model";

const urls = {
  booking: "https://leadstar.pl/c?pid=113532&tid=3093&ha=1159818751&r=9112",
  esky: "https://leadstar.pl/c?pid=113532&tid=4255&ha=553205780&r=3135",
  fly: "https://leadstar.pl/c?pid=113532&tid=5766&ha=2136958803&r=4939",
  airalo: "https://airalo.tpk.mx/h85pu3fm",
  airhelp: "https://airhelp.tpk.mx/3BQgti8u",
  coffee: "https://buycoffee.to/mateusz-kozlowski",
} as const;

const escapedUrl = (url: string) => url.replaceAll("&", "&amp;");
const disclosure = (locale: Locale) => locale === "pl" ? "Reklama · link partnerski" : "Advertisement · affiliate link";
const arrow = '<svg viewBox="0 0 18 18" aria-hidden="true"><path d="M5 13L13 5M6.5 5H13v6.5"/></svg>';

function partnerLink(url: string, label: string, locale: Locale) {
  const newTab = locale === "pl" ? ", otwiera nową kartę" : ", opens a new tab";
  return `<div class="wls"><a class="wl" href="${escapedUrl(url)}" target="_blank" rel="sponsored nofollow noopener noreferrer"><span>${label}<small class="tg" style="display:block">${disclosure(locale)}</small><span class="vh">${newTab}</span></span>${arrow}</a></div>`;
}

function inSection(html: string, id: string, fragment: string) {
  return html.replace(new RegExp(`(<section id="${id}">[\\s\\S]*?)(</section>)`), (_, body: string, close: string) => `${body}${fragment}${close}`);
}

function coffee(locale: Locale, home: boolean) {
  const heading = locale === "pl" ? "Wesprzyj KRK.flights" : "Support KRK.flights";
  const message = locale === "pl"
    ? "Tworzę tę stronę po godzinach. Jeśli Ci się przydaje, możesz wesprzeć jej utrzymanie."
    : "I build this site in my spare time. If you find it useful, you can help keep it running.";
  const label = locale === "pl" ? "Postaw kawę" : "Buy me a coffee";
  const link = `<a href="${urls.coffee}" target="_blank" rel="noopener noreferrer">${label} ↗</a>`;
  return home
    ? `<section class="support"><h2>${heading}</h2><p>${message}</p>${link}</section>`
    : `<section id="support"><h2>${heading}</h2><p>${message}</p><div class="wls"><a class="wl" href="${urls.coffee}" target="_blank" rel="noopener noreferrer"><span>${label}</span>${arrow}</a></div></section>`;
}

export function addPartnerContent(html: string, path: string | undefined, locale: Locale) {
  const pl = locale === "pl";
  if (path === "/pl" || path === "/en") {
    html = html.replace("</div></div></main>", `${coffee(locale, true)}</div></div></main>`);
  }
  if (path === "/pl/kiedy-mgla-balice" || path === "/en/fog-season-krakow-airport") {
    html = html.replace("</article></div>", `${coffee(locale, false)}</article></div>`);
  }
  if (path === "/pl/opozniony-lot" || path === "/en/delayed-flight") {
    html = inSection(html, pl ? "opieka" : "care", pl
      ? `<p>Jeśli musisz sam znaleźć nocleg, zapytaj linię o zasady zwrotu i zachowaj rachunek.</p>${partnerLink(urls.booking, "Poszukaj noclegu na Booking.com", locale)}`
      : `<p>If you need to arrange your own hotel, ask the airline about reimbursement and keep your receipt.</p>${partnerLink(urls.booking, "Find a hotel on Booking.com", locale)}`);
    html = inSection(html, pl ? "przylot" : "arrival", pl
      ? "<p>Mgła może być nadzwyczajną okolicznością. Jeśli przyczyn opóźnienia było więcej, poproś linię o wyjaśnienie. Prawo do odszkodowania zależy od okoliczności.</p>"
      : "<p>Fog can be an extraordinary circumstance. If several things caused the delay, ask the airline for an explanation. Compensation depends on the circumstances.</p>");
  }
  if (path === "/pl/odwolany-lot" || path === "/en/cancelled-flight") {
    html = inSection(html, pl ? "drugi-bilet" : "another-ticket", pl
      ? `<p>Przed zakupem ustal z linią, jakie rozwiązanie proponuje i kto pokryje koszt.</p>${partnerLink(urls.esky, "Porównaj loty na eSky", locale)}`
      : `<p>Before buying another ticket, ask the airline what it can offer and who will cover the cost.</p>${partnerLink(urls.esky, "Compare flights on eSky", locale)}`);
  }
  if (path === "/pl/przekierowany-lot" || path === "/en/diverted-flight") {
    html = inSection(html, "transport", pl
      ? `<p>Jeśli potrzebujesz noclegu, najpierw zapytaj linię o hotel. Zachowaj rachunek, gdy musisz zorganizować go samodzielnie.</p>${partnerLink(urls.booking, "Poszukaj noclegu na Booking.com", locale)}`
      : `<p>If you need to stay overnight, ask the airline about a hotel first. Keep your receipt if you have to arrange it yourself.</p>${partnerLink(urls.booking, "Find a hotel on Booking.com", locale)}`);
    html = inSection(html, pl ? "reklamacja" : "claim", pl
      ? `<p>Przekierowanie z powodu mgły nie daje automatycznie prawa do odszkodowania. Reklamację możesz złożyć samodzielnie. AirHelp bezpłatnie sprawdzi sprawę, a za odzyskanie pieniędzy pobiera opłatę; sprawdź <a href="https://www.airhelp.pl/nasze-oplaty/" target="_blank" rel="noopener noreferrer">cennik</a>.</p>${partnerLink(urls.airhelp, "Sprawdź sprawę w AirHelp", locale)}`
      : `<p>A fog diversion does not automatically entitle you to compensation. You can claim directly from the airline. AirHelp checks cases for free and charges if it recovers compensation; see its <a href="https://www.airhelp.com/en/our-fees/" target="_blank" rel="noopener noreferrer">fees</a>.</p>${partnerLink(urls.airhelp, "Check your case with AirHelp", locale)}`);
  }
  if (path === "/pl/mgla-balice" || path === "/en/fog-at-krakow-airport") {
    html = inSection(html, pl ? "przed-wyjazdem" : "before-you-leave", pl
      ? `<p>Przed podróżą poza UE sprawdź koszty roamingu i to, czy Twój telefon obsługuje eSIM.</p>${partnerLink(urls.airalo, "Sprawdź pakiety danych w Airalo", locale)}`
      : `<p>Before travelling outside the EU, check your roaming costs and whether your phone supports eSIM.</p>${partnerLink(urls.airalo, "Explore data plans on Airalo", locale)}`);
  }
  if (path === "/pl/poradniki" || path === "/en/guides") {
    const label = pl ? "Oferty wycieczek na Fly.pl" : "Holiday offers on Fly.pl (in Polish)";
    html = html.replace("</footer>", `<p><a href="${escapedUrl(urls.fly)}" target="_blank" rel="sponsored nofollow noopener noreferrer">${label} <small>${disclosure(locale)}</small></a></p></footer>`);
  }
  return html;
}
