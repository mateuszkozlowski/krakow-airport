import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { claudeRoutes } from "../src/lib/claude-routes";
import { decorateClaudeDocument } from "../src/lib/weather/claude-preview";
import { updatedPages } from "../src/lib/page-dates";

function page(path: string) {
  const route = claudeRoutes.find((item) => item.path === path);
  assert.ok(route, path);
  return decorateClaudeDocument(readFileSync(`prototypes/claude/${route.filename}`, "utf8"), route.locale, { ...route, production: true });
}

for (const [path, date, exactText] of [
  ["/pl/ils-balice", "Sprawdzono 30 grudnia 2026", "Lądowanie utrudniają też niskie chmury. Gdy doliczę godziny z&nbsp;chmurami poniżej 60&nbsp;m, kategoria II wystarczyłaby przez około 65% czasu, w&nbsp;którym pogoda nie pozwala na lądowanie w&nbsp;kategorii I. To optymistyczny wynik, bo zwykle chmury zaczynały się wtedy na około 30&nbsp;m, czyli tam, gdzie pilot musi już widzieć światła albo pas."],
  ["/en/ils-krakow-airport", "Reviewed 30 December 2026", "Low cloud makes landing harder too. If I add the hours with cloud below 60&nbsp;m, category II would be enough for about 65% of the time when the weather rules out a category I landing. That is an optimistic figure: in most of those hours the cloud started at about 30&nbsp;m, the height at which the pilot must already see the lights or the runway."],
] as const) test(`ILS guide keeps the visibility statistics and publishes the specified revision: ${path}`, () => {
  const html = page(path);
  assert.ok(html.includes(date));
  assert.ok(html.includes(exactText));
  assert.ok(html.includes(path.startsWith("/pl")
    ? "To procent pomiarów i&nbsp;czasu, a&nbsp;nie uratowanych lotów. Nie wiem, ile samolotów wtedy przylatywało ani które z&nbsp;nich mogłyby skorzystać z&nbsp;kategorii II."
    : "These are shares of measurements and time, not of flights saved. I don't know how many planes were due to land then, or which of them could have used category II."));
  assert.equal(updatedPages[path], "2026-12-30");
  assert.ok(html.includes('"dateModified":"2026-12-30"'));
  for (const n of path.startsWith("/pl") ? ["77%", "2204", "1703", "501"] : ["77%", "2,204", "1,703", "501"]) assert.ok(html.includes(n), `${path}: ${n}`);
});

for (const [path, links] of [
  ["/pl/ils-balice", ["/pl/kiedy-mgla-balice#godziny"]],
  ["/en/ils-krakow-airport", ["/en/fog-season-krakow-airport#hours"]],
  ["/pl/kiedy-mgla-balice", ["/pl/jakosc-prognozy"]],
  ["/en/fog-season-krakow-airport", ["/en/forecast-quality"]],
  ["/pl/przekierowany-lot", ["/pl/parking-balice", "/pl/opozniony-lot"]],
  ["/en/diverted-flight", ["/en/krakow-airport-parking", "/en/delayed-flight"]],
  ["/pl/odwolany-lot", ["/pl/opozniony-lot"]],
  ["/en/cancelled-flight", ["/en/delayed-flight"]],
  ["/pl/opozniony-lot", ["/pl/przekierowany-lot"]],
  ["/en/delayed-flight", ["/en/diverted-flight"]],
  ["/pl/prawa-pasazera", ["/pl/przekierowany-lot"]],
  ["/en/passenger-rights", ["/en/diverted-flight"]],
  ["/pl/hotel-i-posilki", ["/pl/przekierowany-lot"]],
  ["/en/hotel-and-meals", ["/en/diverted-flight"]],
  ["/pl/burza-snieg-wiatr", ["/pl/przekierowany-lot"]],
  ["/en/storms-snow-wind-flights", ["/en/diverted-flight"]],
] as const) test(`related guides include the requested links without more than five rows: ${path}`, () => {
  const html = page(path);
  const section = html.match(/<section id="[^"]+"><h2>(?:Przyda się też|Also useful)<\/h2><div class="wls">([\s\S]*?)<\/div><\/section>/)?.[1];
  assert.ok(section, path);
  const hrefs = [...section.matchAll(/<a class="wl" href="([^"]+)"/g)].map((match) => match[1]);
  assert.ok(hrefs.length <= 5, `${path}: ${hrefs.length} rows`);
  for (const href of links) assert.equal(hrefs.filter((item) => item === href).length, 1, `${path}: ${href}`);
});

test("guide index and app pages include the requested localized links", () => {
  for (const [index, quality, app, fog] of [
    ["/pl/poradniki", "/pl/jakosc-prognozy", "/pl/aplikacja", "/pl/kiedy-mgla-balice#godziny"],
    ["/en/guides", "/en/forecast-quality", "/en/android-app", "/en/fog-season-krakow-airport#hours"],
  ] as const) {
    assert.ok(page(index).includes(`href="${quality}"`));
    assert.ok(page(app).includes(`href="${fog}"`));
  }
});

test("every page footer contains the localized guides link immediately before methodology", () => {
  for (const route of claudeRoutes) {
    const html = page(route.path);
    const footer = html.match(/<footer\b[^>]*>[\s\S]*?<\/footer>/)?.[0];
    assert.ok(footer, route.path);
    const guides = route.locale === "pl" ? "/pl/poradniki" : "/en/guides";
    const methodology = route.locale === "pl" ? "/pl/metodologia" : "/en/methodology";
    const hrefs = [...footer.matchAll(/<a\b[^>]*href="([^"]+)"/g)].map((match) => match[1]);
    assert.equal(hrefs.filter((href) => href === guides).length, 1, route.path);
    assert.equal(hrefs.indexOf(methodology), hrefs.indexOf(guides) + 1, route.path);
  }
});
