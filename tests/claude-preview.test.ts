import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { decorateClaudeDocument, renderClaudePreview } from "../src/lib/weather/claude-preview";
import { assess } from "../src/lib/weather/engine";
import { observation } from "../src/lib/weather/parse";
import { currentView } from "../src/lib/weather/current-view";
import { shareForecastPeriod } from "../src/lib/weather/forecast";
import { passengerOutlook } from "../src/lib/weather/presentation";
import type { Locale, Snapshot } from "../src/lib/weather/model";

const now = Date.parse("2026-12-25T12:00:00Z");
const iso = (ms: number) => new Date(ms).toISOString();
const observed = observation(
  "EPKK 251200Z 07804KT 0500 FG BKN002 04/03 Q1013",
  iso(now),
);
const fresh = () => ({
  state: "fresh" as const,
  fetchedAt: iso(now),
  detail: "fixture",
});
function snapshot(): Snapshot {
  const c = observed.conditions;
  return {
    version: 2,
    generatedAt: iso(now),
    observed,
    history: [observed],
    current: {
      arrival: assess(c, "arrival"),
      departure: assess(c, "departure"),
    },
    forecast: [
      {
        start: iso(now),
        end: iso(now + 5 * 3600000),
        conditions: c,
        arrival: assess(c, "arrival"),
        departure: assess(c, "departure"),
        scenarios: [],
        source: "TAF",
      },
    ],
    sources: {
      metar: fresh(),
      taf: fresh(),
      model: fresh(),
      ensemble: fresh(),
    },
    ensemble: [],
    taf: { raw: "", issued: iso(now), end: iso(now + 5 * 3600000) },
    fogSignal: null,
  };
}

test("Claude preview uses the existing current and forecast assessments, including gaps", () => {
  for (const locale of ["pl", "en"] as Locale[]) {
    const data = snapshot();
    const original = readFileSync(
      `prototypes/claude/${locale === "pl" ? "nowa" : "home"}.html`,
      "utf8",
    );
    const html = renderClaudePreview(data, now, locale, original);
    const embedded = html.match(/const KRK_RESULTS=(.*);\n/)?.[1];
    assert.ok(embedded);
    const results = JSON.parse(embedded);
    for (const [key, operation] of [
      ["dep", "departure"],
      ["arr", "arrival"],
    ] as const) {
      const current = currentView(data, operation, locale, now);
      const said = ({ expected, possible, kind, ...rest }: Record<string, unknown>) => {
        void expected; void possible; void kind;
        return rest;
      };
      assert.deepEqual(said(results[0][key]), {
        level: current.level,
        message: current.message,
      });
      for (let i = 1; i < results.length; i++) {
        const p = shareForecastPeriod(data, iso(now + i * 3600000), now);
        const outlook = passengerOutlook(p, operation, locale);
        assert.deepEqual(said(results[i][key]), outlook);
        // What is drawn: the level in the headline, and a worse one only as possible.
        const expected = outlook.tone === "visibility" ? 1 : outlook.headline ?? outlook.level;
        assert.equal(results[i][key].expected, expected);
        assert.equal(results[i][key].possible, outlook.level !== null && outlook.level > (expected ?? 0) ? outlook.level : null);
      }
    }
    assert.equal(results.at(-1).dep.level, null);
    assert.ok(html.includes('src="/claude-preview/consent-popup.js?v=20261227-1"'));
    assert.match(html, /src="grafika\.js\?v=20261227-4"/);
    assert.match(html, /src="scena\.js\?v=20270101-2"/);
    assert.doesNotMatch(html, /Jeśli się pojawi|If so, flights may be delayed/);
    assert.notEqual(
      html.match(/const D=([^\n]*);/)?.[1],
      original.match(/const D=([^\n]*);/)?.[1],
    );
  }
});

test("original guide templates retain their content, real links, and indexing metadata", async () => {
  const { claudeRoutes } = await import("../src/lib/claude-routes");
  const { decorateClaudeDocument } =
    await import("../src/lib/weather/claude-preview");
  for (const route of claudeRoutes.filter((item) => item.kind !== "home")) {
    const original = readFileSync(
      `prototypes/claude/${route.filename}`,
      "utf8",
    );
    const html = decorateClaudeDocument(original, route.locale, {
      ...route,
      production: true,
    });
    assert.ok(
      html.includes(
        `<link rel="canonical" href="https://www.krk.flights${route.path}">`,
      ),
      route.path,
    );
    assert.ok(
      html.includes(`href="https://www.krk.flights${route.alternate}"`),
      route.path,
    );
    assert.ok(
      !html.includes('<meta name="robots" content="noindex,nofollow">'),
      route.path,
    );
    assert.ok(!html.includes('<aside class="ad"'), route.path);
    assert.ok(
      !/href=["'](?!https:)[^"']+\.html(?:[#?][^"']*)?["']/.test(html),
      route.path,
    );
    assert.ok(!html.includes('src="zgoda.js"'), route.path);
    assert.ok(html.includes('data-analytics="on"'), route.path);
  }
});

test("rendered prototype links resolve to the intended registered pages", async () => {
  const { claudeRoutes } = await import("../src/lib/claude-routes");
  const paths = new Set(claudeRoutes.map((route) => route.path));
  for (const route of claudeRoutes) {
    const original = readFileSync(`prototypes/claude/${route.filename}`, "utf8");
    const html = decorateClaudeDocument(original, route.locale, { ...route, production: true });
    for (const match of html.matchAll(/\bhref=["']([^"']+)["']/g)) {
      const href = match[1];
      if (href.startsWith("#") || /^https?:/.test(href) || href.startsWith("mailto:") || href.startsWith("/claude-preview/") || href.includes("${")) continue;
      const pathname = new URL(href, "https://www.krk.flights/claude-preview/").pathname;
      assert(paths.has(pathname) || pathname === "/icon.svg" || pathname === "/api/app/pobierz" || pathname === "/manifest.webmanifest", `${route.path}: ${href}`);
    }
    if (route.path === "/pl") assert.match(html, /href="\/pl\/kiedy-mgla-balice"/);
    if (route.path === "/en") assert.match(html, /href="\/en\/fog-season-krakow-airport"/);
  }
});

test("published pages include the requested AdSense account tag", async () => {
  const { claudeRoutes } = await import("../src/lib/claude-routes");
  for (const route of claudeRoutes) {
    const original = readFileSync(`prototypes/claude/${route.filename}`, "utf8");
    const html = decorateClaudeDocument(original, route.locale, { ...route, production: true });
    assert.equal((html.match(/<meta name="google-adsense-account" content="ca-pub-2158235492134914">/g) ?? []).length, 1, route.path);
    assert.equal((html.match(/<script async src="https:\/\/pagead2\.googlesyndication\.com\/pagead\/js\/adsbygoogle\.js\?client=ca-pub-2158235492134914" crossorigin="anonymous"><\/script>/g) ?? []).length, /\/(?:prywatnosc|privacy)$/.test(route.path) ? 0 : 1, route.path);
  }
});

test("published pages include the partner script once in the head", async () => {
  const { claudeRoutes } = await import("../src/lib/claude-routes");
  const { partnerScriptTag } = await import("../src/lib/partner-script");
  for (const route of claudeRoutes) {
    const original = readFileSync(`prototypes/claude/${route.filename}`, "utf8");
    const html = decorateClaudeDocument(original, route.locale, { ...route, production: true });
    const head = html.slice(html.indexOf("<head>"), html.indexOf("</head>"));
    assert.equal(head.split(partnerScriptTag).length - 1, 1, route.path);
    assert.equal(html.split(partnerScriptTag).length - 1, 1, route.path);
  }
});

test("shared links retain exact minutes and use the requested model assessment", () => {
  const data = snapshot(),
    at = iso(now + 90 * 60000);
  const original = readFileSync("prototypes/claude/nowa.html", "utf8");
  const html = renderClaudePreview(data, now, "pl", original, {
    initialAt: at,
    operation: "arrival",
  });
  const rows = JSON.parse(html.match(/const D=(.*);\n/)![1]);
  const init = JSON.parse(html.match(/const KRK_INITIAL=(.*);\n/)![1]);
  const results = JSON.parse(html.match(/const KRK_RESULTS=(.*);\n/)![1]);
  assert.equal(rows[init.index][0], Date.parse(at));
  assert.equal(init.op, "arr");
  const { expected, possible, kind, ...said } = results[init.index].arr;
  assert.deepEqual(said, passengerOutlook(shareForecastPeriod(data, at, now), "arrival", "pl"));
  assert.deepEqual([expected, possible, kind], [said.headline ?? said.level, null, "fog"]);
  assert.match(html, /hm:q\.getHours\(\)/);
});

test("quality page replaces demonstration results when the history is unavailable", async () => {
  const { applyLiveQuality } =
    await import("../src/lib/weather/claude-quality");
  const { evaluate } = await import("../src/lib/weather/quality");
  const { evaluateShadow } = await import("../src/lib/weather/shadow-quality");
  const quality = {
    available: false,
    ...evaluate([], []),
    shadow: { available: false, ...evaluateShadow([], [], "test") },
  };
  for (const [locale, name] of [
    ["pl", "jakosc-prognozy"],
    ["en", "forecast-quality"],
  ] as const) {
    const source = readFileSync(`prototypes/claude/${name}.html`, "utf8");
    const html = applyLiveQuality(source, locale, quality, now);
    const result = html.match(
      new RegExp(
        `<section id="${locale === "pl" ? "wyniki" : "results"}">[\\s\\S]*?</section>`,
      ),
    )?.[0];
    assert.ok(result);
    assert.ok(!result.includes("0,0087") && !result.includes("0.0087"));
    assert.ok(!result.includes("<table"));
    assert.ok(
      result.includes(
        locale === "pl" ? "chwilowo niedostępna" : "temporarily unavailable",
      ),
    );
  }
});

test("expired or invalid shared times do not masquerade as the requested forecast", () => {
  const source = readFileSync("prototypes/claude/nowa.html", "utf8");
  for (const at of [null, iso(now - 3600000), iso(now + 49 * 3600000)]) {
    const html = renderClaudePreview(snapshot(), now, "pl", source, {
      requested: true,
      initialAt: at,
    });
    assert.match(html, /Nie mam prognozy dla wybranej godziny/);
    const init = JSON.parse(html.match(/const KRK_INITIAL=(.*);\n/)![1]);
    assert.equal(init.index, 0);
  }
});

test("runway scene uses the selected forecast and exact time in both languages", () => {
  for (const [locale, filename] of [
    ["pl", "nowa"],
    ["en", "home"],
  ] as const) {
    const source = readFileSync(`prototypes/claude/${filename}.html`, "utf8");
    const html = renderClaudePreview(snapshot(), now, locale, source);
    assert.ok(html.includes("z=W.scene(x.c)"));
    assert.ok(/sc\?\.set\(\{\.\.\.x\.c,rag:[^}]+\},x\.t\)/.test(html));
    assert.ok(!html.includes("sc?.set(H[0].c,H[0].t)"));
    assert.ok(html.includes('id="vis-base"'));
    assert.ok(html.includes('id="vis-alt"'));
    assert.ok(
      html.includes("forecast for ${day(x)} ${hh}") ||
        html.includes("prognoza na ${day(x)} ${hh}"),
    );
    const entries = JSON.parse(html.match(/const D=(.*);\n/)![1]);
    assert.equal(entries[1][5][0], 500);
    assert.equal(entries.at(-1)[5][0], null);
  }
});

test("good visibility headline remains distinct from an unknown cloud ceiling", () => {
  const data = snapshot();
  const period = data.forecast[0];
  period.source = "model";
  period.conditions = { ...period.conditions, visibility: 7200, ceiling: null, cavok: false, weather: [], rvr: [] };
  period.scenarios = [];
  period.arrival = assess(period.conditions, "arrival");
  period.departure = assess(period.conditions, "departure");
  for (const [locale, filename, headline, warning] of [
    ["pl", "nowa", "Na razie nie widać utrudnień", "Dobra widzialność."],
    ["en", "home", "No sign of disruption so far", "Good visibility."],
  ] as const) {
    const source = readFileSync(`prototypes/claude/${filename}.html`, "utf8");
    const html = renderClaudePreview(data, now, locale, source, { initialAt: iso(now + 3600000), operation: "arrival" });
    assert.ok(html.includes(`<p class="hd" id="h" style="--t:var(--t1)">${headline}</p>`));
    assert.ok(html.includes(warning));
    assert.doesNotMatch(html, /Wstępna prognoza|Early forecast|poznamy bliżej lotu|known closer to the flight/);
    assert.ok(html.includes("({visibility:1,chance:0})[x.model[op].tone]??x.model[op].headline??r.l??0"));
    const results = JSON.parse(html.match(/const KRK_RESULTS=(.*);\n/)![1]);
    assert.equal(results[1].arr.level, null);
    assert.equal(results[1].arr.tone, "visibility");
  }
});

test("fog and ILS guides publish the figures from the reproducible analysis", () => {
  const facts = JSON.parse(readFileSync("src/lib/weather/artifacts/fog-guide.json", "utf8"));
  const page = (file: string, locale: Locale, path: string) =>
    decorateClaudeDocument(readFileSync(`prototypes/claude/${file}`, "utf8"), locale, { path }).replaceAll("&nbsp;", " ");
  for (const [locale, file, path] of [
    ["pl", "kiedy-mgla-balice.html", "/pl/kiedy-mgla-balice"],
    ["en", "fog-season-krakow-airport.html", "/en/fog-season-krakow-airport"],
  ] as const) {
    const html = page(file, locale, path);
    const number = new Intl.NumberFormat(locale === "pl" ? "pl-PL" : "en-GB", { minimumFractionDigits: 1 });
    for (const value of facts.fogDaysPerMonth) assert.ok(html.includes(`>${number.format(value)}</td>`), String(value));
    // Hour map: every cell, both limits and the no-JavaScript default come from the same artifact.
    const map = JSON.parse(readFileSync("src/lib/weather/artifacts/low-visibility.json", "utf8"));
    for (const grid of [map.days, map.below550, map.below300]) assert.ok(html.includes(JSON.stringify(grid)));
    const cells = html.match(/<div class="hc">([\s\S]*?)<\/div>/)![1].match(/<i class="c\d/g)!;
    assert.equal(cells.length, 288);
    cells.forEach((cell, i) => {
      const count = map.below550[Math.floor(i / 24)][i % 24], percent = (100 * count) / map.days[Math.floor(i / 24)][i % 24];
      assert.equal(+cell.at(-1)!, !count ? 0 : percent < 2 ? 1 : percent < 5 ? 2 : percent < 10 ? 3 : 4);
    });
    assert.ok(html.includes(`${map.below550[10][7]} ${locale === "pl" ? "z" : "of"} ${map.days[10][7]}`));
    assert.equal((html.match(/<select id="hm-[mh]">/g) || []).length, 2);
    assert.match(html, /Iowa Environmental Mesonet/);
    assert.equal(facts.episodesOverHour.nightMedianEnd, 7.5);
    assert.equal(facts.episodesOverHour.nightP90End, 10.5);
    assert.match(html, locale === "pl" ? /do 7:30, a w dziewięciu na dziesięć do 10:30/ : /by 7:30AM half the time, and by 10:30AM nine times out of ten/);
    assert.match(html, locale === "pl" ? /43,5 godziny/ : /43\.5 hours/);
  }
  for (const [locale, file, path] of [
    ["pl", "ils-balice.html", "/pl/ils-balice"],
    ["en", "ils-krakow-airport.html", "/en/ils-krakow-airport"],
  ] as const) {
    const html = page(file, locale, path);
    for (const value of Object.values(facts.rvr) as number[])
      assert.ok(html.includes(locale === "pl" ? String(value) : value.toLocaleString("en-GB")), String(value));
    assert.match(html, locale === "pl" ? /21 stycznia 2027/ : /21 January 2027/);
  }
});

test("quality details use paired scores, and only a single best score is named", async () => {
  const { applyLiveQuality } = await import("../src/lib/weather/claude-quality");
  const { evaluate } = await import("../src/lib/weather/quality");
  const { evaluateShadow } = await import("../src/lib/weather/shadow-quality");
  const shadow = evaluateShadow([], [], "test");
  for (const row of Object.values(shadow.paired)) {
    row.samples = 40;
    row.positiveReadings = 1;
    row.brier = 0.02;
  }
  const quality = { available: true, ...evaluate([], []), shadow: { available: true, ...shadow } };
  for (const [locale, name] of [["pl", "jakosc-prognozy"], ["en", "forecast-quality"]] as const) {
    const html = applyLiveQuality(readFileSync(`prototypes/claude/${name}.html`, "utf8"), locale, quality, now);
    assert.match(html, /<details class="qd"><summary>(?:Szczegóły|Details)<\/summary>/);
    const named = locale === "pl" ? "Na razie najmniej myli się mój model." : "So far my model has the smallest error.";
    assert.ok(!html.includes(named), "a tie has no leader");
    const ahead = { ...quality, shadow: { ...quality.shadow, paired: { ...shadow.paired, model: { ...shadow.paired.model, brier: 0.01 } } } };
    assert.ok(applyLiveQuality(readFileSync(`prototypes/claude/${name}.html`, "utf8"), locale, ahead, now).includes(named));
    assert.ok(html.includes(locale === "pl" ? "TAF (przybliżenie)" : "TAF (approximation)"));
    assert.ok(html.includes(locale === "pl" ? "tę samą mgłę" : "the same fog"));
  }
});

test("fog guidance gives the measured clearing time and never promises one", () => {
  for (const [locale, file, path] of [
    ["pl", "mgla-balice.html", "/pl/mgla-balice"],
    ["en", "fog-at-krakow-airport.html", "/en/fog-at-krakow-airport"],
  ] as const) {
    const html = decorateClaudeDocument(readFileSync(`prototypes/claude/${file}`, "utf8"), locale, { path, production: true });
    assert.match(html, /10:30/);
    assert.match(html, locale === "pl" ? /trzyma cały dzień/ : /fog lasts all day/);
  }
});

test("every live-data patch applies to the home templates and leaves no sample data", (t) => {
  const errors = t.mock.method(console, "error", () => {});
  for (const [locale, name, other] of [["pl", "nowa", "/en"], ["en", "home", "/pl"]] as const) {
    const source = readFileSync(`prototypes/claude/${name}.html`, "utf8");
    const at = iso(now + 3600000);
    const html = renderClaudePreview(snapshot(), now, locale, source, {
      production: true, kind: "home", path: `/${locale}`, alternate: other, initialAt: at, operation: "arrival",
    });
    assert.deepEqual(errors.mock.calls.map((call) => call.arguments[0]), []);
    assert.ok(html.includes("krkRefreshWeather"));
    assert.ok(html.includes("c.cloudsKnown?"));
    // Switching the language keeps the chosen hour and direction.
    assert.ok(html.includes(`href="${other}?at=${encodeURIComponent(at)}&amp;operation=arrival" lang=`));
    const departure = renderClaudePreview(snapshot(), now, locale, source, {
      production: true, kind: "home", path: `/${locale}`, alternate: other, operation: "departure",
    });
    assert.ok(departure.includes(`href="${other}?operation=departure" lang=`));
  }
  renderClaudePreview(snapshot(), now, "pl", "<html><head></head><body></body></html>");
  assert.ok(errors.mock.callCount() > 0);
});

test("clouds without a ceiling do not look like missing data", () => {
  const source = readFileSync("prototypes/claude/nowa.html", "utf8");
  for (const [type, expected] of [["TAF", "bez wpływu"], ["model", "nieznane"]] as const) {
    const data = snapshot();
    const period = data.forecast[0];
    period.source = type;
    period.conditions = { ...period.conditions, visibility: 9999, ceiling: null, cavok: false, weather: [], rvr: [] };
    const html = renderClaudePreview(data, now, "pl", source, { initialAt: iso(now + 3600000) });
    assert.ok(html.includes(`<dt>Chmury</dt><dd class="v">${expected}</dd>`), type);
  }
});

test("partner links use the language of the page and the working privacy address", () => {
  for (const file of ["cancelled-flight", "delayed-flight", "passenger-rights", "privacy", "prywatnosc"]) {
    const html = readFileSync(`prototypes/claude/${file}.html`, "utf8");
    assert.doesNotMatch(html, /airhelp\.com\/en\/privacy-policy/);
    if (file !== "prywatnosc") assert.doesNotMatch(html, /airhelp\.com\/pl\//);
  }
});

test("missing pages use the current design, working links and noindex", () => {
  for (const [locale, name] of [["pl", "404"], ["en", "404-en"]] as const) {
    const html = decorateClaudeDocument(readFileSync(`prototypes/claude/${name}.html`, "utf8"), locale, { production: true });
    assert.match(html, /noindex/);
    assert.doesNotMatch(html, /claude-preview\?lang|\.html"/);
  }
});

test("about pages explain the data and link to independently checked forecast quality", () => {
  for (const [locale, file, path, quality, methodology] of [
    ["pl", "o-stronie.html", "/pl/o-stronie", "/pl/jakosc-prognozy", "/pl/metodologia"],
    ["en", "about.html", "/en/about", "/en/forecast-quality", "/en/methodology"],
  ] as const) {
    const html = decorateClaudeDocument(readFileSync(`prototypes/claude/${file}`, "utf8"), locale, { path, production: true });
    assert.match(html, /METAR/);
    assert.match(html, /TAF/);
    assert.match(html, /Open-Meteo/);
    assert.ok(html.includes(`href="${quality}"`));
    assert.ok(html.includes(`href="${methodology}"`));
    assert.ok(html.includes("mailto:hi@mateuszkozlowski.xyz"));
    assert.ok(html.includes(locale === "pl" ? "nie obraz z kamery" : "not a live camera image"));
    assert.ok(html.includes(locale === "pl" ? "nie wpływa obecnie" : "does not currently affect"));
  }
});


test("arrivals are shown first by default, while explicit departures remain selected", () => {
  for (const [locale, filename] of [["pl", "nowa"], ["en", "home"]] as const) {
    const source = readFileSync(`prototypes/claude/${filename}.html`, "utf8");
    const data = snapshot();
    for (const operation of [undefined, "arrival", "departure"] as const) {
      const html = renderClaudePreview(data, now, locale, source, { operation });
      const expected = operation === "departure" ? "dep" : "arr";
      const init = JSON.parse(html.match(/const KRK_INITIAL=(.*);\n/)![1]);
      assert.equal(init.op, expected);
      assert.ok(html.indexOf('id="arr"') < html.indexOf('id="dep"'));
      assert.ok(html.includes(`<button id="${expected}" aria-pressed="true">`));
      assert.ok(html.includes(`<button id="${expected === "arr" ? "dep" : "arr"}" aria-pressed="false">`));
      const outcome = currentView(data, operation === "departure" ? "departure" : "arrival", locale, now);
      assert.ok(html.includes(outcome.message));
    }
  }
});

test("insights show measured trend and qualified RVR only with fresh observations", async () => {
  const { weatherInsights } = await import("../src/lib/weather/insights");
  const data = snapshot();
  const readings = [
    observation("EPKK 251100Z 07804KT 3000 BKN010 04/03 Q1013", iso(now - 3600000)),
    observation("EPKK 251130Z 07804KT 1500 BKN005 04/03 Q1013", iso(now - 1800000)),
    observation("EPKK 251200Z 07804KT 0500 R25/M0600V1200U FG BKN002 04/03 Q1013", iso(now)),
  ];
  data.observed = readings[2];
  data.history = readings;
  const insights = weatherInsights(data, "pl", now);
  assert.equal(insights.trend, "↓ spadła w ciągu 1 godz.");
  assert.equal(insights.cloudTrend, "↓ obniżyły się w ciągu 1 godz.");
  assert.equal(insights.rvr, "Wzdłuż pasa 25: poniżej 600 – 1200 m ↑ w ciągu 10 min przed pomiarem");
  const template = readFileSync("prototypes/claude/nowa.html", "utf8");
  const current = renderClaudePreview(data, now, "pl", template, { production: true, kind: "home" });
  assert.match(current, /<p class="runway-reading" id="runway-reading">Wzdłuż pasa 25:/);
  assert.match(current, /<small>↓ spadła w ciągu 1 godz\.<\/small>/);
  assert.match(current, /<small>↓ obniżyły się w ciągu 1 godz\.<\/small>/);
  assert.doesNotMatch(current, /id="next-change"/);
  const future = renderClaudePreview(data, now, "pl", template, { production: true, kind: "home", initialAt: iso(now + 3600000) });
  assert.match(future, /<p class="runway-reading" id="runway-reading" hidden>/);
  data.sources.metar = { ...data.sources.metar, state: "stale" };
  assert.equal(weatherInsights(data, "pl", now).rvr, null);
  assert.equal(weatherInsights(data, "pl", now).trend, null);
  assert.equal(weatherInsights(data, "pl", now).cloudTrend, null);
});


test("cloud trend is hidden if any recent ceiling is missing, and future hours do not carry trends", async () => {
  const { weatherInsights } = await import("../src/lib/weather/insights");
  const data = snapshot();
  const observations = [
    observation("EPKK 251100Z 07804KT 3000 BKN002 04/03 Q1013", iso(now - 3600000)),
    observation("EPKK 251130Z 07804KT 5000 BKN006 04/03 Q1013", iso(now - 1800000)),
    observation("EPKK 251200Z 07804KT 8000 BKN010 04/03 Q1013", iso(now)),
  ];
  data.observed = observations[2]; data.history = observations;
  assert.equal(weatherInsights(data, "pl", now).cloudTrend, "↑ podniosły się w ciągu 1 godz.");
  const html = renderClaudePreview(data, now, "pl", readFileSync("prototypes/claude/nowa.html", "utf8"), { initialAt: iso(now + 3600000), kind: "home" });
  assert.doesNotMatch(html, /<small>↑ podniosły się w ciągu 1 godz\.<\/small>/);
  observations[1].conditions.ceiling = null;
  assert.equal(weatherInsights(data, "pl", now).cloudTrend, null);
  observations[1].conditions.ceiling = 600;
  observations[0].at = iso(now - 2 * 3600000);
  assert.equal(weatherInsights(data, "pl", now).cloudTrend, null);
});

test("only an exact single runway-25 RVR may receive a scene marker", async () => {
  const { weatherInsights } = await import("../src/lib/weather/insights");
  const data = snapshot();
  const at = (group: string) => {
    data.observed = observation(`EPKK 251200Z 07804KT 4000 ${group} NSC 04/03 Q1013`, iso(now));
    return weatherInsights(data, "pl", now);
  };
  assert.deepEqual(at("R25/0400D").rvrMarker, { value: 400 });
  assert.match(at("R25/0400D").rvr!, /↓ w ciągu 10 min przed pomiarem/);
  assert.equal(at("R25/M0400").rvrMarker, null);
  assert.equal(at("R25/0400V0800").rvrMarker, null);
  assert.equal(at("R07/0400").rvrMarker, null);
  assert.equal(at("R25/0400 R07/0600").rvrMarker, null);
});

test("current RVR overrides general visibility consistently in the headline, timeline and scene marker", async () => {
  const { weatherInsights } = await import("../src/lib/weather/insights");
  const data = snapshot();
  data.observed = observation("EPKK 251200Z 07804KT 9999 R25/0400D NSC 04/03 Q1013", iso(now));
  data.current = { arrival: assess(data.observed.conditions, "arrival"), departure: assess(data.observed.conditions, "departure") };
  assert.equal(data.current.arrival.level, 4);
  assert.equal(data.current.arrival.basis, "rvr");
  assert.deepEqual(weatherInsights(data, "pl", now).rvrMarker, { value: 400 });
  const html = renderClaudePreview(data, now, "pl", readFileSync("prototypes/claude/nowa.html", "utf8"), { kind: "home" });
  assert.match(html, /Pogoda może uniemożliwić lądowanie/);
  assert.match(html, /Wzdłuż pasa 25: 400 m ↓ w ciągu 10 min przed pomiarem/);
  const results = JSON.parse(html.match(/const KRK_RESULTS=(.*);\n/)![1]);
  assert.equal(results[0].arr.level, 4);
  data.sources.metar.state = "stale";
  assert.equal(weatherInsights(data, "pl", now).rvrMarker, null);
});
