import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { appDays, appPage } from "../src/lib/weather/app-forecast";
import { renderClaudePreview } from "../src/lib/weather/claude-preview";
import { assess } from "../src/lib/weather/engine";
import { observation } from "../src/lib/weather/parse";
import type { Conditions, Snapshot } from "../src/lib/weather/model";

const now = Date.parse("2026-12-25T12:00:00Z");
const hour = 3600000;
const iso = (ms: number) => new Date(ms).toISOString();
const graphics = readFileSync("public/claude-preview/grafika.js", "utf8");
const status = () => ({ state: "fresh" as const, fetchedAt: iso(now), detail: "fixture" });
function snapshot(): Snapshot {
  const observed = observation("EPKK 251200Z 07804KT 0500 FG BKN002 04/03 Q1013", iso(now));
  const clear: Conditions = { ...observed.conditions, visibility: 9999, ceiling: null, weather: [], cavok: true };
  const period = (from: number, to: number, c: Conditions) => ({
    start: iso(now + from * 3600000), end: iso(now + to * 3600000), conditions: c,
    arrival: assess(c, "arrival"), departure: assess(c, "departure"), scenarios: [], source: "TAF" as const,
  });
  return {
    version: 2, generatedAt: iso(now), observed, history: [observed],
    current: { arrival: assess(observed.conditions, "arrival"), departure: assess(observed.conditions, "departure") },
    forecast: [period(0, 5, observed.conditions), period(5, 49, clear)],
    sources: { metar: status(), taf: status(), model: status(), ensemble: status() },
    ensemble: [], taf: { raw: "", issued: iso(now), end: iso(now + 49 * 3600000) }, fogSignal: null, warnings: [],
  };
}

for (const [locale, file, fog, fine] of [
  ["pl", "nowa", /mgła/i, /dobra widzialność/i],
  ["en", "home", /fog/i, /good visibility/i],
] as const)
  test(`the app gets the page's own sentences (${locale})`, () => {
    const template = readFileSync(`prototypes/claude/${file}.html`, "utf8");
    const data = snapshot();
    const { hours, now: say, events } = appPage(data, now, locale, template, graphics);
    assert.equal(hours.length, 49);
    assert.equal(hours[0].t, now);
    assert.equal(hours[1].arr[0], 4);
    assert.match(hours[1].arr[2], fog);
    assert.match(hours[10].arr[2], fine);
    assert.equal(hours[10].arr[0], 1);
    assert.match(say.arr!.headline, locale === "pl" ? /^Gęsta mgła do 18:00$/ : /^Dense fog until 18:00$/);
    assert.equal(say.arr!.level, 4);
    // App 1.5 takes hours[i] and drops what has already begun, so a spell in progress stays out of its list.
    assert.deepEqual(say.arr!.next, events.arr);
    assert.deepEqual(events.arr.map((e) => [e.i, e.kind, e.level, e.percent, e.end]), [[0, "fog", 4, null, now + 5 * hour]]);
    assert.deepEqual(hours[1].arr.slice(3), [4, null, null, "fog"]);
    assert.deepEqual(hours[10].arr.slice(3), [1, null, null, null]);
    // The page draws the same three values for the same hour.
    const html = renderClaudePreview(data, now, locale, template, { production: true, kind: "home" });
    const results = JSON.parse(html.match(/^const KRK_RESULTS=(.*);$/m)![1]);
    hours.forEach((h, i) => {
      for (const op of ["dep", "arr"] as const) {
        const r = results[i][op];
        assert.deepEqual(h[op].slice(3, 6), [r.expected, r.possible, r.chance ?? null]);
      }
    });
    const list = JSON.parse(html.match(/^let KRK_NEXT=(.*);$/m)![1]);
    assert.deepEqual(list.arr.map(({ when, say, ...e }: Record<string, unknown>) => {
      void when; void say;
      return e;
    }), events.arr);
    for (const h of hours)
      for (const v of [h.dep, h.arr]) {
        assert.ok(v[1].length > 5);
        assert.doesNotMatch(v[1] + v[2], /[<>]|undefined|NaN/);
      }
  });

test("ten-day chances keep the hour and drop missing values", () => {
  const el = (n: string, v: string) =>
    `<dwd:Forecast dwd:elementName="${n}"><dwd:value> ${v} </dwd:value></dwd:Forecast>`;
  const kml = `<dwd:IssueTime>2026-12-25T09:00:00.000Z</dwd:IssueTime><kml:name>12566</kml:name>${[10, 11, 12]
    .map((h) => `<dwd:TimeStep>2026-12-25T${h}:00:00.000Z</dwd:TimeStep>`).join("")}${el("VV", "900.00 5000.00 -")}${el("VV10", "61.00 - 7.00")}${el("wwT", "0.00 1.00 -")}${el("wwS", "3.00 2.00 12.40")}`;
  assert.deepEqual(appDays(kml), {
    from: Date.parse("2026-12-25T10:00:00Z"),
    hours: [[61, 0, 3], null, [7, 0, 12]],
  });
});

test("app 1.5 still gets the nearest trouble first and never a percentage as a fact", () => {
  const data = snapshot();
  const fog = data.observed!.conditions, clear = { ...fog, visibility: 9999, ceiling: null, weather: [], cavok: true };
  const snow = { ...clear, visibility: 4000, weather: ["SN"], cavok: false };
  const at = (from: number, to: number, c: Conditions, risk?: Conditions) => ({
    start: iso(now + from * hour), end: iso(now + to * hour), conditions: c,
    arrival: assess(c, "arrival"), departure: assess(c, "departure"), source: "TAF" as const,
    scenarios: risk ? [{ kind: "TEMPO" as const, probability: 30, conditions: risk, arrival: assess(risk, "arrival"), departure: assess(risk, "departure") }] : [],
  });
  data.forecast = [at(0, 5, clear), at(5, 8, snow), at(8, 20, clear), at(20, 23, clear, fog), at(23, 49, clear)];
  data.observed = null; data.current = null as never; data.history = [];
  const days = { from: now, hours: Array.from({ length: 90 }, (_, n) => (n > 54 && n < 60 ? [0, 0, 70] as [number, number, number] : null)) };
  const template = readFileSync("prototypes/claude/nowa.html", "utf8");
  const { hours, now: say, events } = appPage(data, now, "pl", template, graphics, days);
  assert.deepEqual(hours[21].arr.slice(3), [1, 4, 30, "fog"]);
  assert.equal(hours[21].arr[0], 4);
  assert.deepEqual(events.arr.map((e) => [e.i, e.kind, e.percent, e.percentIsMax]), [[5, "snow", null, false], [20, "fog", 30, false], [-1, "snow", 70, true]]);
  assert.ok(say.arr);
  {
    assert.deepEqual(say.arr.next.map((e) => e.i), [5, 20, -1]);
    assert.match(say.arr.next[0].text, /^Dziś 18–21: śnieg$/);
    assert.match(say.arr.next[1].text, /^Jutro 9–12: 30% szans na gęstą mgłę$/);
  }
});
