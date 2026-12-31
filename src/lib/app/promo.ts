import type { Locale } from "../weather/model";
import { appRelease } from "./release";

const DOWNLOAD = "/api/app/pobierz";
const arrow = '<svg viewBox="0 0 18 18" aria-hidden="true"><path d="M3 9h12M10 4l5 5-5 5"/></svg>';
const mark = '<svg viewBox="0 0 18 18" aria-hidden="true"><path d="M2 16L16 2M5 2h11v11"/></svg>';
const notice = (when: string, title: string, text: string) => `<li><i>${mark}</i><div><small>KRK.flights · ${when}</small><b>${title}</b><span>${text}</span></div></li>`;

const css = `<link rel="stylesheet" href="/claude-preview/aplikacja.css?v=20261230-1"><script src="/claude-preview/aplikacja.js?v=20261230-1" defer></script>`;

const section = {
  pl: `<section class="apka" id="aplikacja"><div class="apka-t"><h2>Lecisz za kilka dni?</h2><p>W&nbsp;aplikacji na Androida sprawdzisz szansę na mgłę, burzę i&nbsp;śnieg do 10&nbsp;dni naprzód. Dodaj swój lot, a&nbsp;telefon da Ci znać, gdy prognoza się zmieni.</p><a class="apka-b" href="aplikacja.html?z=glowna">Zobacz aplikację${arrow}</a><p class="apka-q"><img src="/claude-preview/aplikacja/qr.svg" width="96" height="96" alt="Kod QR do strony aplikacji" loading="lazy"><span>Zeskanuj telefonem z&nbsp;Androidem</span></p></div><div class="apka-v"><img src="/claude-preview/aplikacja/telefon.webp" width="660" height="1247" alt="Ekran lotu w aplikacji: marznąca mgła może uniemożliwić lądowanie" loading="lazy"><ul class="apka-n" aria-label="Przykładowe powiadomienie">${notice("19:00", "Mama z Londynu: pogoda może uniemożliwić lądowanie", "Przylot jutro o 11:00.")}</ul></div></section>`,
  en: `<section class="apka" id="app"><div class="apka-t"><h2>Flying in a few days?</h2><p>The Android app shows the chance of fog, storms and snow up to 10&nbsp;days ahead. Add your flight and your phone will tell you when the forecast changes.</p><a class="apka-b" href="android-app.html?z=glowna">See the app${arrow}</a><p class="apka-q"><img src="/claude-preview/aplikacja/qr-en.svg" width="96" height="96" alt="QR code for the app page" loading="lazy"><span>Scan it with an Android phone</span></p></div><div class="apka-v"><img src="/claude-preview/aplikacja/telefon-en.webp" width="660" height="1247" alt="A flight in the app: freezing fog may prevent landing" loading="lazy"><ul class="apka-n" aria-label="Example alert">${notice("19:00", "Mum from London: weather may prevent landings", "Arrives tomorrow at 11:00.")}</ul></div></section>`,
};

const guides = [
  "/pl/mgla-balice", "/pl/kiedy-mgla-balice", "/pl/burza-snieg-wiatr", "/pl/ile-wczesniej-na-lotnisku",
  "/en/fog-at-krakow-airport", "/en/fog-season-krakow-airport", "/en/storms-snow-wind-flights", "/en/how-early-krakow-airport",
];

/** Links to the app on every page, a section on both home pages and one line in the weather guides. */
export function addAppPromo(html: string, path: string | undefined, locale: Locale) {
  const pl = locale === "pl";
  const page = pl ? "aplikacja.html" : "android-app.html";
  const own = path === "/pl/aplikacja" || path === "/en/android-app";
  if (own) html = fillPage(html);
  else html = html.replace(/(<nav aria-label="(?:Stopka|Footer)">)/, `$1<a href="${page}?z=stopka">${pl ? "Aplikacja na Androida" : "Android app"}</a>`);
  html = html
    .replace("</head>", `${css}</head>`)
    .replace(/<nav aria-label="(?:Na stronie|Main)">/, `$&<a class="apka-m" href="${page}?z=menu">${pl ? "Aplikacja" : "App"}</a>`);
  if (path === "/pl" || path === "/en") html = html.replace('<div class="mo">', `<div class="mo">${section[locale]}`);
  if (path && guides.includes(path))
    html = html.replace(/(?:Przyda się też|Also useful)<\/h2><div class="wls">/, `$&<a class="wl" href="${page}?z=poradnik"><span>${pl ? "Powiadomienia o&nbsp;pogodzie przed lotem, aplikacja na Androida" : "Weather alerts before your flight, Android app"}</span>${arrow}</a>`);
  return html;
}

function fillPage(html: string) {
  const play = appRelease.channel === "play";
  return html
    .replace(play ? /<!--apk-->[\s\S]*?<!--\/apk-->/g : /<!--play-->[\s\S]*?<!--\/play-->/g, "")
    .replace(/<!--\/?(?:apk|play)-->/g, "")
    .replaceAll("{{wersja}}", appRelease.version)
    .replaceAll("{{rozmiar}}", appRelease.size)
    .replaceAll("{{size}}", appRelease.size.replace(",", "."))
    .replaceAll("{{pobierz}}", `${DOWNLOAD}?z=strona`);
}
