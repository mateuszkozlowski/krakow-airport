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
    assert.equal(url.pathname, "/3BQgti8u");
  }
  assert.match(match[0], /target="_blank"/);
  assert.match(match[0], /rel="sponsored nofollow noopener noreferrer"/);
  assert.match(match[0], /(?:Reklama · link partnerski|Advertisement · affiliate link)/);
  if (label !== "Fly.pl") {
    assert.match(match[0], /class="vh"/);
    assert.match(html, /\.vh\{[^}]*position:absolute[^}]*width:1px/);
  }
});

test("the guide button starts hidden and the end of the timeline points to the app", () => {
  for (const [path, guide, app] of [["/pl", "/pl/mgla-balice", "/pl/aplikacja"], ["/en", "/en/fog-at-krakow-airport", "/en/android-app"]] as const) {
    const html = page(path);
    assert.ok(html.includes(`id="go" href="${guide}" hidden`));
    assert.ok(html.includes(`id="fog-help" href="${app}?z=os" hidden`));
  }
});

test("the guide under a spell follows what it is", () => {
  for (const [file, locale, guides] of [
    ["nowa", "pl", { fog: ["Jak mgła wpływa na loty", "mgla-balice"], weather: ["Burza, śnieg i wiatr a loty", "burza-snieg-wiatr"], delay: ["Co robić przy opóźnieniu", "opozniony-lot"] }],
    ["home", "en", { fog: ["How fog affects flights", "fog-at-krakow-airport"], weather: ["Storms, snow, wind and flights", "storms-snow-wind-flights"], delay: ["What to do about a delay", "delayed-flight"] }],
  ] as const) {
    const source = readFileSync(`prototypes/claude/${file}.html`, "utf8");
    const definition = source.match(/^const guideOf=.*$/m)?.[0];
    assert.ok(definition, file);
    const guideOf = runInNewContext(`${definition}\nguideOf`) as (kind: string | null) => [string, string];
    const check = (kind: string | null, [text, page]: readonly [string, string]) =>
      assert.deepEqual([...guideOf(kind)], [text, `${page}.html`], `${locale} ${kind}`);
    check("fog", guides.fog);
    for (const kind of ["storm", "snow", "wind", "ice", "rain"]) check(kind, guides.weather);
    check(null, guides.delay);
    // Links in the script are published with the public addresses.
    const html = page(`/${locale}`);
    for (const [text, path] of Object.values(guides)) assert.ok(html.includes(`['${text}','/${locale}/${path}']`), `${locale} ${path}`);
  }
});

test("diversion guidance keeps direct claiming before the affiliate offer", () => {
  for (const [path, direct] of [["/pl/przekierowany-lot", "Reklamację możesz złożyć samodzielnie"], ["/en/diverted-flight", "You can claim directly from the airline"]] as const) {
    const html = page(path);
    assert(html.indexOf(direct) >= 0 && html.indexOf(direct) < html.indexOf("https://airhelp.tpk.mx/3BQgti8u"));
  }
});

test("support links use the owner's account and fog statistics stay free of affiliate links", () => {
  for (const path of ["/pl/mgla-balice", "/en/fog-at-krakow-airport"])
    assert.doesNotMatch(page(path), /airalo|leadstar\.pl|airhelp/i);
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
