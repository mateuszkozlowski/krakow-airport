import { test } from "node:test";
import assert from "node:assert/strict";
import { fogEnded, until, verdict, type VerdictHour } from "../src/lib/weather/verdict";
import { assess } from "../src/lib/weather/engine";
import { assessmentOutlook } from "../src/lib/weather/presentation";
import { observation } from "../src/lib/weather/parse";
import type { CurrentView } from "../src/lib/weather/current-view";
import type { Conditions, Locale, Observation, Period } from "../src/lib/weather/model";

// 1:20 in Kraków, 30 December 2026.
const now = Date.parse("2026-12-30T00:20:00Z");
const hour = 3600000;
const top = Date.parse("2026-12-30T00:00:00Z");
const clear: Conditions = observation("EPKK 300000Z 25008KT CAVOK 04/01 Q1020", "2026-12-30T00:00:00Z").conditions;
const fog = { ...clear, visibility: 300, ceiling: 100, weather: ["FG"], cavok: false } as Conditions;
const mist = { ...clear, visibility: 1400, ceiling: 800, weather: ["BR"], cavok: false } as Conditions;

const outlook = (c: Conditions) => assessmentOutlook(assess(c, "arrival"), "pl", "arrival");
/** 48 full hours; `at` gives the weather for the hour after the i-th step. */
const hours = (at: (i: number) => Conditions | null, taf = 48): VerdictHour[] =>
  Array.from({ length: 48 }, (_, i) => {
    const c = at(i + 1);
    const start = top + (i + 1) * hour;
    if (!c) return { at: start, source: null, outlook: { level: null, message: "" }, period: null };
    const period = {
      start: new Date(start).toISOString(), end: new Date(start + hour).toISOString(), conditions: c,
      arrival: assess(c, "arrival"), departure: assess(c, "departure"), scenarios: [], source: i + 1 < taf ? "TAF" : "model",
    } as unknown as Period;
    return { at: start, source: i + 1 < taf ? "TAF" : "model", outlook: outlook(c), period };
  });
const current = (c: Conditions, fresh = true) => {
  const assessment = assess(c, "arrival");
  return { fresh, level: assessment.level, message: outlook(c).message, assessment, conditions: c } as unknown as CurrentView;
};
const say = (c: Conditions, list: VerdictHour[], locale: Locale = "pl", extra: Partial<Parameters<typeof verdict>[0]> = {}) =>
  verdict({ now, locale, operation: "arrival", current: current(c), present: null, hours: list, fogEnded: null, ...extra });

test("calm hours end where the first worse hour starts", () => {
  const list = hours((i) => (i >= 6 && i < 9 ? mist : clear));
  assert.equal(say(clear, list)!.headline, "Spokojnie do 7:00");
  assert.equal(say(clear, list, "en")!.headline, "Good conditions until 7:00");
  assert.equal(say(clear, list)!.level, 1);
});

test("a window that ends for lack of data says at least", () => {
  assert.equal(say(clear, hours((i) => (i < 10 ? clear : null)))!.headline, "Spokojnie co najmniej do 11:00");
  assert.equal(say(clear, hours((i) => (i < 10 ? clear : null)), "en")!.headline, "Good conditions until at least 11:00");
  assert.equal(say(clear, hours((i) => (i < 2 ? clear : null)))!.headline, "Pogoda teraz nie przeszkadza");
  assert.equal(say(clear, hours(() => clear))!.headline, "Spokojnie dziś i jutro");
});

test("trouble within an hour is not hidden behind a calm window", () => {
  const v = say(clear, hours((i) => (i < 4 ? fog : clear)))!;
  assert.equal(v.headline, "Pogoda teraz nie przeszkadza");
  assert.equal(v.from, top + hour);
});

test("present trouble says how long it lasts and what it means", () => {
  const list = hours((i) => (i < 5 ? fog : clear));
  const v = say(fog, list)!;
  assert.equal(v.headline, "Gęsta mgła do 6:00");
  assert.equal(v.level, 4);
  assert.equal(v.detail, assessmentOutlook({ level: 4 }, "pl", "arrival").message);
  assert.equal(v.from, top + 5 * hour);
  // One better hour inside does not split the fog.
  assert.equal(say(fog, hours((i) => (i < 5 && i !== 3 ? fog : clear)))!.headline, "Gęsta mgła do 6:00");
  // The airport forecast ends in fog, the model has no cloud height.
  assert.match(say(fog, hours((i) => (i < 10 ? fog : clear), 10))!.headline, /co najmniej do 11:00$/);
});

test("a measurement worse than the forecast gives no end time", () => {
  const v = say(fog, hours(() => clear))!;
  assert.equal(v.headline, "Gęsta mgła");
  assert.match(v.detail, /poprawę w ciągu godziny/);
});

test("forecast-only verdict omits the missing-report message", () => {
  const list = hours((i) => (i < 5 ? clear : fog));
  const v = say(clear, list, "pl", { current: current(clear, false), present: list[0] })!;
  assert.match(v.headline, /^Spokojnie do 6:00$/);
  assert.equal(v.detail, "");
  assert.equal(say(clear, list, "en", { current: current(clear, false), present: list[0] })!.detail, "");
  const fogHours = hours((i) => (i < 5 ? fog : clear));
  const fogVerdict = say(fog, fogHours, "pl", { current: current(fog, false), present: fogHours[0] })!;
  assert.equal(fogVerdict.level, 4);
  assert.equal(fogVerdict.detail, assessmentOutlook({ level: 4 }, "pl", "arrival").message);
  assert.equal(say(clear, list, "pl", { current: current(clear, false), present: null }), null);
});

test("the day is named only when the hour could mislead", () => {
  const at = (t: string) => Date.parse(t);
  const evening = at("2026-12-30T19:00:00Z");
  assert.equal(until(at("2026-12-31T05:00:00Z"), evening, "pl"), "6:00");
  assert.equal(until(at("2026-12-31T19:00:00Z"), evening, "pl"), "20:00 jutro");
  assert.equal(until(at("2027-01-01T05:00:00Z"), evening, "pl"), "6:00 w piątek");
  assert.equal(until(at("2026-12-31T23:00:00Z"), evening, "en"), "midnight tomorrow");
  // Clocks go forward: 2:00 does not exist.
  assert.equal(until(at("2027-03-28T01:00:00Z"), at("2027-03-27T22:00:00Z"), "pl"), "3:00");
});

const report = (minutes: number, c: Conditions) => ({ at: new Date(now - minutes * 60000).toISOString(), raw: "", conditions: c }) as unknown as Observation;
const judge = (o: Observation) => assess(o.conditions, "arrival");
const ended = (...list: [number, Conditions][]) => fogEnded(list.map(([m, c]) => report(m, c)), now, judge);

test("after dense fog the delays get a few hours, not more", () => {
  assert.equal(ended([110, fog], [80, clear], [50, clear], [20, clear]), now - 80 * 60000);
  assert.equal(ended([50, fog], [20, clear]), now - 20 * 60000);
  assert.equal(ended([20, fog]), null, "still foggy");
  assert.equal(ended([80, mist], [50, clear], [20, clear]), null, "mist does not stop landings");
  assert.equal(ended([260, fog], [230, clear], [20, clear]), null, "short fog, over 3 hours ago");
  assert.equal(ended([350, fog], [290, fog], [230, fog], [200, clear], [20, clear]), now - 200 * 60000, "fog of 2.5 hours");
  assert.equal(ended([400, fog], [340, fog], [290, fog], [260, clear], [20, clear]), null, "over 4 hours ago");
  const v = say(clear, hours(() => clear), "pl", { fogEnded: now - hour })!;
  assert.deepEqual([v.headline, v.level], ["Mgła ustąpiła", 2]);
  assert.match(v.detail, /mogą/);
});
