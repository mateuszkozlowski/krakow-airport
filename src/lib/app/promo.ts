import type { Locale } from "../weather/model";
import { appRelease } from "./release";

const DOWNLOAD = "/api/app/pobierz";
const arrow = '<svg viewBox="0 0 18 18" aria-hidden="true"><path d="M3 9h12M10 4l5 5-5 5"/></svg>';
const mark = '<svg viewBox="0 0 18 18" aria-hidden="true"><path d="M2 16L16 2M5 2h11v11"/></svg>';
const notice = (when: string, title: string, text: string) => `<li><i>${mark}</i><div><small>KRK.flights · ${when}</small><b>${title}</b><span>${text}</span></div></li>`;

const css = `<link rel="stylesheet" href="/claude-preview/aplikacja.css?v=20261229-1"><script src="/claude-preview/aplikacja.js?v=20261229-1" defer></script>`;

const section = `<section class="apka" id="aplikacja"><div class="apka-t"><h2>Lecisz później?</h2><p>Dodaj lot w aplikacji na Androida. Dzień wcześniej dostaniesz prognozę, a&nbsp;jeśli pogoda się pogorszy, telefon da Ci znać.</p><a class="apka-b" href="aplikacja.html?z=glowna">Zobacz aplikację${arrow}</a><p class="apka-q"><img src="/claude-preview/aplikacja/qr.svg" width="96" height="96" alt="Kod QR do strony aplikacji" loading="lazy"><span>Zeskanuj telefonem z&nbsp;Androidem</span></p></div><div class="apka-v"><img src="/claude-preview/aplikacja/telefon.webp" width="660" height="1247" alt="Ekran lotu w aplikacji: marznąca mgła może uniemożliwić lądowanie" loading="lazy"><ul class="apka-n" aria-label="Przykładowe powiadomienie">${notice("19:00", "Mama z Londynu: pogoda może uniemożliwić lądowanie", "Przylot jutro o 11:00.")}</ul></div></section>`;

/** Links to the app on every page, a section on the Polish home page and one line in the fog guides. */
export function addAppPromo(html: string, path: string | undefined, locale: Locale) {
  const own = path === "/pl/aplikacja" || path === "/en/android-app";
  if (own) html = fillPage(html);
  const footer = locale === "pl" ? '<a href="aplikacja.html?z=stopka">Aplikacja na Androida</a>' : '<a href="android-app.html?z=stopka">Android app</a>';
  if (!own) html = html.replace(/(<nav aria-label="(?:Stopka|Footer)">)/, `$1${footer}`);
  if (own || locale === "pl") html = html.replace("</head>", `${css}</head>`);
  html = html.replace('<nav aria-label="Main">', '<nav aria-label="Main"><a class="apka-m" href="android-app.html?z=menu">App</a>');
  if (locale !== "pl") return html;
  html = html.replace('<nav aria-label="Na stronie">', '<nav aria-label="Na stronie"><a class="apka-m" href="aplikacja.html?z=menu">Aplikacja</a>');
  if (path === "/pl") html = html.replace('<div class="mo">', `<div class="mo">${section}`);
  if (path && ["/pl/mgla-balice", "/pl/kiedy-mgla-balice", "/pl/burza-snieg-wiatr", "/pl/ile-wczesniej-na-lotnisku"].includes(path))
    html = html.replace('Przyda się też</h2><div class="wls">', `Przyda się też</h2><div class="wls"><a class="wl" href="aplikacja.html?z=poradnik"><span>Powiadomienia o&nbsp;pogodzie przed lotem, aplikacja na Androida</span>${arrow}</a>`);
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
