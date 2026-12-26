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
      assert.deepEqual(results[0][key], {
        level: current.level,
        message: current.message,
      });
      for (let i = 1; i < results.length; i++) {
        const p = shareForecastPeriod(data, iso(now + i * 3600000), now);
        assert.deepEqual(results[i][key], passengerOutlook(p, operation, locale));
      }
    }
    assert.equal(results.at(-1).dep.level, null);
    assert.ok(html.includes('src="/claude-preview/consent-popup.js"'));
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
      !/href=["'][^"']+\.html(?:[#?][^"']*)?["']/.test(html),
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
      assert(paths.has(pathname) || pathname === "/icon.svg" || pathname === "/manifest.webmanifest", `${route.path}: ${href}`);
    }
    if (route.path === "/pl") assert.match(html, /href="\/pl\/kiedy-mgla-balice"/);
    if (route.path === "/en") assert.match(html, /href="\/en\/fog-season-krakow-airport"/);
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
  assert.deepEqual(
    results[init.index].arr,
    passengerOutlook(shareForecastPeriod(data, at, now), "arrival", "pl"),
  );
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
    assert.ok(html.includes("sc?.set(x.c,x.t)"));
    assert.ok(!html.includes("sc?.set(H[0].c,H[0].t)"));
    assert.ok(html.includes("marks(x.c)"));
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
    ["pl", "nowa", "Dobra widoczność", "Brak danych o wysokości chmur."],
    ["en", "home", "Good visibility", "Cloud height unavailable."],
  ] as const) {
    const source = readFileSync(`prototypes/claude/${filename}.html`, "utf8");
    const html = renderClaudePreview(data, now, locale, source, { initialAt: iso(now + 3600000), operation: "arrival" });
    assert.ok(html.includes(`<p class="hd" id="h" style="--t:var(--t1)">${headline}</p>`));
    assert.ok(html.includes(warning));
    assert.ok(html.includes("x.model[op].tone==='visibility'?1:r.l??0"));
    const results = JSON.parse(html.match(/const KRK_RESULTS=(.*);\n/)![1]);
    assert.equal(results[1].arr.level, null);
    assert.equal(results[1].arr.tone, "visibility");
  }
});

test("historical and ILS guides publish only the verified scope in both languages", () => {
  for (const [file, locale, path] of [
    ["kiedy-mgla-balice.html", "pl", "/pl/kiedy-mgla-balice"],
    ["fog-season-krakow-airport.html", "en", "/en/fog-season-krakow-airport"],
    ["ils-balice.html", "pl", "/pl/ils-balice"],
    ["ils-krakow-airport.html", "en", "/en/ils-krakow-airport"],
    ["mgla-balice.html", "pl", "/pl/mgla-balice"],
    ["fog-at-krakow-airport.html", "en", "/en/fog-at-krakow-airport"],
    ["poradniki.html", "pl", "/pl/poradniki"],
    ["guides.html", "en", "/en/guides"],
  ] as const) {
    const html = decorateClaudeDocument(readFileSync(`prototypes/claude/${file}`, "utf8"), locale, { path });
    assert.doesNotMatch(html, /21 stycznia 2027|21 January 2027|77%|192 tysiące|192,000|11 years|11&nbsp;lat/);
    if (path.includes("kiedy-mgla") || path.includes("fog-season")) {
      assert.match(html, /2021–2025/);
      assert.match(html, /87[ ,\s]614/);
      assert.match(html, /Iowa Environmental Mesonet/);
    }
  }
});

test("fog guide offers accessible months and keeps historical hourly values in HTML", () => {
  for (const [locale, file, path] of [
    ["pl", "kiedy-mgla-balice.html", "/pl/kiedy-mgla-balice"],
    ["en", "fog-season-krakow-airport.html", "/en/fog-season-krakow-airport"],
  ] as const) {
    const html = decorateClaudeDocument(readFileSync(`prototypes/claude/${file}`, "utf8"), locale, { path });
    assert.equal((html.match(/class="fog-month"/g) || []).length, 12);
    assert.match(html, /id="fog-hours"/);
    assert.match(html, /00:00–05:59/);
    assert.match(html, /aria-live="polite"/);
    assert.ok(html.includes(locale === "pl" ? "nie powie" : "not the chance"));
    assert.ok(html.includes(locale === "pl" ? "/pl/mgla-balice" : "/en/fog-at-krakow-airport"));
  }
});

test("quality chart uses paired scores and explains the TAF approximation", async () => {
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
    assert.match(html, /class="quality-chart"/);
    assert.match(html, /class="quality-track" aria-hidden="true"/);
    assert.ok(html.includes(locale === "pl" ? "TAF (przybliżenie)" : "TAF (approximation)"));
    assert.ok(html.includes(locale === "pl" ? "tę samą mgłę" : "not independent"));
  }
});

test("fog guidance does not claim a fixed clearing time or universal landing minimum", () => {
  for (const [locale, file, path] of [
    ["pl", "mgla-balice.html", "/pl/mgla-balice"],
    ["en", "fog-at-krakow-airport.html", "/en/fog-at-krakow-airport"],
  ] as const) {
    const html = decorateClaudeDocument(readFileSync(`prototypes/claude/${file}`, "utf8"), locale, { path, production: true });
    assert.doesNotMatch(html, /10:30|550&nbsp;m|21 stycznia 2027|21 January 2027/);
    assert.match(html, /RVR/);
    assert.match(html, locale === "pl" ? /nie jest pewna/ : /timing is uncertain/);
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
