import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { appDays, appPage } from "../src/lib/weather/app-forecast";
import { assess } from "../src/lib/weather/engine";
import { observation } from "../src/lib/weather/parse";
import type { Conditions, Snapshot } from "../src/lib/weather/model";

const now = Date.parse("2026-12-25T12:00:00Z");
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
    const { hours, now: say } = appPage(snapshot(), now, locale, template, graphics);
    assert.equal(hours.length, 49);
    assert.equal(hours[0].t, now);
    assert.equal(hours[1].arr[0], 4);
    assert.match(hours[1].arr[2], fog);
    assert.match(hours[10].arr[2], fine);
    assert.equal(hours[10].arr[0], 1);
    assert.match(say.arr!.headline, locale === "pl" ? /^Gęsta mgła do 18:00$/ : /^Dense fog until 18:00$/);
    assert.equal(say.arr!.level, 4);
    assert.deepEqual(say.arr!.next, []);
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
