import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { evaluate, type Prediction } from "../src/lib/weather/quality";
import { evaluateShadow } from "../src/lib/weather/shadow-quality";
import { applyLiveQuality } from "../src/lib/weather/claude-quality";
import { decorateClaudeDocument } from "../src/lib/weather/claude-preview";
import { claudeRoutes } from "../src/lib/claude-routes";
import type { Observation } from "../src/lib/weather/model";

const start = Date.parse("2026-12-26T00:00:00Z"), hour = 3600000;
const iso = (t: number) => new Date(t).toISOString();
// Hour, forecast chance of visibility below 1000 m, measured visibility.
const series: [number, number | null, number][] = [
  [3, 1, 400], [4, 1, 300], [5, 0, 800], [6, 1, 1500], [7, 0, 9999],
  [14, 1, 3000], [15, null, 200], [20, 0, 9999],
];
const now = start + 30 * hour;
const predictions = series.map(([h, p]) => ({
  id: `p${h}`, recordedAt: iso(start + (h - 3) * hour), target: iso(start + h * hour), source: "TAF", arrival: 1, departure: 1, visibilityProbability: p,
})) as Prediction[];
const observations = series.map(([h, , v]) => ({ at: iso(start + h * hour), raw: `m${h}`, conditions: { visibility: v, weather: [] } })) as unknown as Observation[];

test("hours next to each other make one episode, ambiguous hours are left out", () => {
  const q = evaluate(predictions, observations, now);
  assert.deepEqual([q.matched, q.scored, q.hits, q.misses, q.falseAlarms, q.correctNegatives], [8, 7, 2, 1, 2, 2]);
  assert.deepEqual(q.episodes, [
    { from: iso(start + 14 * hour), to: iso(start + 14 * hour), hits: 0, misses: 0, falseAlarms: 1, lowest: 3000 },
    { from: iso(start + 3 * hour), to: iso(start + 6 * hour), hits: 2, misses: 1, falseAlarms: 1, lowest: 300 },
  ]);
  assert.equal(q.since, iso(start + 3 * hour));
});

const page = (locale: "pl" | "en", q: object) =>
  applyLiveQuality(readFileSync(`prototypes/claude/${locale === "pl" ? "jakosc-prognozy" : "forecast-quality"}.html`, "utf8"), locale,
    { available: true, ...q, shadow: { available: true, ...evaluateShadow([], [], "test") } } as never, now).replaceAll("&nbsp;", " ");

test("the quality page shows four counts and never one accuracy percentage", () => {
  const q = evaluate(predictions, observations, now);
  for (const locale of ["pl", "en"] as const) {
    const html = page(locale, q);
    const part = html.match(new RegExp(`<section id="${locale === "pl" ? "synoptyk" : "forecaster"}">[\\s\\S]*?</section>`))![0];
    assert.deepEqual([...part.matchAll(/<dd>(\d+)<\/dd>/g)].map((m) => +m[1]), [2, 1, 2, 2]);
    assert.doesNotMatch(part, /%|undefined|NaN|null/);
    assert.ok(part.includes(locale === "pl" ? "zapowiedziała 2 z 3" : "2 of 3"));
    assert.ok(part.includes(locale === "pl" ? "Pomijam 1 godzinę" : "leave out 1 hour"));
    assert.ok(part.includes(locale === "pl" ? "26 grudnia, 4:00–8:00" : "26 December, 4:00–8:00"));
  }
});

test("empty and calm periods say so", () => {
  assert.match(page("pl", evaluate([], [], now)), /Zbieram pierwsze porównania/);
  const calm = evaluate(predictions.slice(4, 5), observations.slice(4, 5), now);
  assert.match(page("pl", calm), /ani razu nie spadła/);
  assert.match(page("en", calm), /never fell below/);
});

test("quality and methodology use the guide layout and matching localized breadcrumbs", () => {
  for (const [locale, qualityPath, methodPath] of [
    ["pl", "/pl/jakosc-prognozy", "/pl/metodologia"],
    ["en", "/en/forecast-quality", "/en/methodology"],
  ] as const) {
    for (const path of [qualityPath, methodPath]) {
      const route = claudeRoutes.find((r) => r.path === path)!;
      const template = readFileSync(`prototypes/claude/${route.filename}`, "utf8");
      const content = route.kind === "quality" ? page(locale, evaluate(predictions, observations, now)) : template;
      const html = decorateClaudeDocument(content, locale, { ...route, production: true });
      assert.match(html, /<main id="tresc" tabindex="-1" class="gd"><div class="hero"><div class="cv">/);
      assert.match(html, /<div class="cols"><details class='toc'>/);
      assert.doesNotMatch(html, /\.gd \.cols\{display:block\}/);
      const crumb = html.match(/<nav class="crumb"[^>]*>[\s\S]*?<\/nav>/)![0];
      assert.ok(crumb.includes(`href="/${locale}"`));
      assert.ok(crumb.includes('aria-current="page"'));
      if (route.kind === "quality") assert.ok(crumb.includes(`href="${methodPath}"`));
      const json = [...html.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/g)]
        .map((match) => JSON.parse(match[1]));
      const trail = json.find((entry) => entry["@type"] === "BreadcrumbList");
      assert.ok(trail);
      assert.deepEqual(trail.itemListElement.map((item: { item: string }) => item.item),
        [
          `https://www.krk.flights/${locale}`,
          `https://www.krk.flights${methodPath}`,
          ...(route.kind === "quality" ? [`https://www.krk.flights${qualityPath}`] : []),
        ]);
      if (route.kind === "quality") {
        const stats = html.match(/<dl class="qs">([\s\S]*?)<\/dl>/)![1];
        assert.deepEqual([...stats.matchAll(/<dd>(\d+)<\/dd>/g)].map((match) => +match[1]), [2, 1, 2, 2]);
      }
    }
  }
});

test("all passenger guides retain the shared guide header and breadcrumb links", () => {
  for (const route of claudeRoutes.filter((r) => r.kind === "guide")) {
    const source = readFileSync(`prototypes/claude/${route.filename}`, "utf8");
    const html = decorateClaudeDocument(source, route.locale, { ...route, production: true });
    assert.match(html, /<main id="tresc" tabindex="-1" class="gd"><div class="hero"><div class="cv">/, route.path);
    const crumb = html.match(/<nav class="crumb"[^>]*>[\s\S]*?<\/nav>/)![0];
    assert.ok(crumb.includes(`href="/${route.locale}"`), route.path);
    assert.ok(crumb.includes(route.locale === "pl" ? 'href="/pl/poradniki"' : 'href="/en/guides"'), route.path);
  }
});
