import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { claudeRoutes } from "../src/lib/claude-routes";
import { decorateClaudeDocument } from "../src/lib/weather/claude-preview";

function page(path: string) {
  const route = claudeRoutes.find((r) => r.path === path);
  assert.ok(route, path);
  return decorateClaudeDocument(readFileSync(`prototypes/claude/${route.filename}`, "utf8"), route.locale, { ...route, production: true });
}

for (const [path, host, label] of [
  ["/pl/opozniony-lot", "leadstar.pl", "Booking.com"],
  ["/en/delayed-flight", "leadstar.pl", "Booking.com"],
  ["/pl/odwolany-lot", "leadstar.pl", "eSky"],
  ["/en/cancelled-flight", "leadstar.pl", "eSky"],
  ["/pl/przekierowany-lot", "leadstar.pl", "Booking.com"],
  ["/en/diverted-flight", "leadstar.pl", "Booking.com"],
  ["/pl/przekierowany-lot", "airhelp.tpk.mx", "AirHelp"],
  ["/en/diverted-flight", "airhelp.tpk.mx", "AirHelp"],
  ["/pl/mgla-balice", "airalo.tpk.mx", "Airalo"],
  ["/en/fog-at-krakow-airport", "airalo.tpk.mx", "Airalo"],
  ["/pl/poradniki", "leadstar.pl", "Fly.pl"],
  ["/en/guides", "leadstar.pl", "Fly.pl"],
] as const) test(`contextual affiliate is labelled and safe: ${path} ${label}`, () => {
  const html = page(path);
  const links = [...html.matchAll(/<a\b[^>]*href="([^"]+)"[^>]*>[\s\S]*?<\/a>/g)];
  const match = links.find((m) => m[1].includes(host) && m[0].includes(label));
  assert.ok(match, `${path}: ${label}`);
  const url = new URL(match[1].replaceAll("&amp;", "&"));
  if (host === "leadstar.pl") {
    assert.equal(url.searchParams.get("pid"), "113532");
    assert.equal(url.searchParams.get("tid"), label === "Booking.com" ? "3093" : label === "eSky" ? "4255" : "5766");
  } else {
    assert.equal(url.pathname, label === "Airalo" ? "/h85pu3fm" : "/3BQgti8u");
  }
  assert.match(match[0], /target="_blank"/);
  assert.match(match[0], /rel="sponsored nofollow noopener noreferrer"/);
  assert.match(match[0], /(?:Reklama · link partnerski|Advertisement · affiliate link)/);
  if (label !== "Fly.pl") {
    assert.match(match[0], /class="vh"/);
    assert.match(html, /\.vh\{[^}]*position:absolute[^}]*width:1px/);
  }
});

test("fog guidance starts hidden and points to the existing localized guide", () => {
  for (const [path, destination] of [["/pl", "/pl/mgla-balice"], ["/en", "/en/fog-at-krakow-airport"]] as const) {
    const html = page(path);
    assert.ok(html.includes(`id="fog-help" href="${destination}" hidden`));
    assert.ok(html.includes("$('fog-help').hidden=!guide"));
  }
});

test("contextual weather links follow the selected assessment and preserve fog and delay priority", () => {
  for (const [file, locale] of [["nowa", "pl"], ["home", "en"]] as const) {
    const source = readFileSync(`prototypes/claude/${file}.html`, "utf8");
    const definition = source.match(/^const guideFor=.*$/m)?.[0];
    assert.ok(definition, file);
    const guideFor = runInNewContext(`${definition}\nguideFor`) as (x: unknown, r: unknown, v: unknown, op: string) => string | null;
    const assessment = (level: number, reasons: string[] = []) => ({ level, reasons });
    const point = (weather: string[], reasons: string[], level = 2, scenarios: unknown[] = []) => ({
      c: { weather }, arr: assessment(level, reasons), dep: assessment(level, reasons), sc: scenarios,
    });
    for (const reason of ["thunderstorm", "hail", "squall", "snow", "heavySnow", "freezingRain", "crosswind", "variableWind", "strongWind", "windShear"]) {
      for (const op of ["arr", "dep"]) {
        for (const level of [2, 3, 4])
          assert.equal(guideFor(point([], [reason], level), { l: level }, null, op), "weather", `${locale} ${op} ${reason} level ${level}`);
        assert.equal(guideFor(point(["FG"], [reason]), { l: 2 }, null, op), "fog", `${locale} fog before ${reason}`);
        assert.equal(guideFor(point([], [reason], 1), { l: 1 }, null, op), null, `${locale} level 1 ${reason}`);
      }
    }
    assert.equal(guideFor(point(["FG"], ["reducedVisibility"]), { l: 2 }, null, "arr"), "fog");
    assert.equal(guideFor(point([], []), { l: 2 }, { level: 2, name: null }, "arr"), "delay");
    assert.equal(guideFor(point(["FG"], ["snow"]), { l: 2 }, { level: 2, name: null }, "arr"), "delay");
    assert.equal(guideFor(point([], ["lowCeiling"], 3), { l: 3 }, null, "arr"), null);
    assert.equal(guideFor(point(["SN"], ["lowCeiling"], 3), { l: 3 }, null, "arr"), null);
    assert.equal(guideFor(point([], ["reducedVisibility"]), { l: 2 }, null, "arr"), null);
    const scenario = { c: { weather: ["TS"] }, arr: assessment(3, ["thunderstorm"]), dep: assessment(3, ["thunderstorm"]) };
    assert.equal(guideFor(point([], [], 1, [scenario]), { l: 3 }, null, "arr"), "weather");
    assert.equal(guideFor(point([], ["lowCeiling"], 3, [{ ...scenario, arr: assessment(1, ["thunderstorm"]) }]), { l: 3 }, null, "arr"), null);
    const html = page(`/${locale}`);
    assert.ok(html.includes(locale === "pl" ? "Co zrobić przy burzy, śniegu lub wietrze ↗" : "What to do in storms, snow or wind ↗"));
    assert.ok(html.includes(locale === "pl" ? "/pl/burza-snieg-wiatr" : "/en/storms-snow-wind-flights"));
  }
});

test("diversion guidance keeps direct claiming before the affiliate offer", () => {
  for (const [path, direct] of [["/pl/przekierowany-lot", "Reklamację możesz złożyć samodzielnie"], ["/en/diverted-flight", "You can claim directly from the airline"]] as const) {
    const html = page(path);
    assert(html.indexOf(direct) >= 0 && html.indexOf(direct) < html.indexOf("https://airhelp.tpk.mx/3BQgti8u"));
  }
});

test("support links use the owner's account and fog statistics stay free of affiliate links", () => {
  for (const path of ["/pl", "/en", "/pl/kiedy-mgla-balice", "/en/fog-season-krakow-airport"]) {
    const html = page(path);
    assert.match(html, /href="https:\/\/buycoffee\.to\/mateusz-kozlowski"/);
    assert.doesNotMatch(html, /leadstar\.pl|airalo\.tpk\.mx|airhelp\.tpk\.mx/);
  }
});

test("existing AirHelp claim guides retain direct self-service and affiliate options", () => {
  for (const path of ["/pl/opozniony-lot", "/en/delayed-flight"]) {
    const html = page(path);
    assert.match(html, /a_aid=krkflights/);
    assert.match(html, path.startsWith("/pl") ? /bez prowizji/ : /without a commission/);
  }
});

test("privacy and about pages explain affiliate links", () => {
  for (const path of ["/pl/prywatnosc", "/en/privacy", "/pl/o-stronie", "/en/about"]) {
    const html = page(path);
    assert.match(html, path.startsWith("/pl") ? /linki partnerskie/i : /affiliate links/i);
  }
});
