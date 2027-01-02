import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { assess, configAt, defaultConfig } from "../src/lib/weather/engine";
import { hazards, hourHazards, rows, saying, weatherEvents, when, whenLong, type EventHour } from "../src/lib/weather/events";
import { passengerOutlook } from "../src/lib/weather/presentation";
import type { Conditions, Operation, Scenario } from "../src/lib/weather/model";

test("event controls keep both events and return to now on a second click or Escape", () => {
  for (const template of ["nowa.html", "home.html"]) {
    const html = readFileSync(new URL(`../prototypes/claude/${template}`, import.meta.url), "utf8");
    const source = html.slice(html.indexOf("$('rows').onclick="), html.indexOf("/* minione zjawisko"));
    const rows: { onclick?: (e: unknown) => void } = {};
    const now = { parentNode: { classList: { add() {}, remove() {} } } };
    const events = [{ start: 1, end: 2, peak: 1, name: "Fog" }, { start: 2, end: 3, peak: 2, name: "Wind" }];
    let keydown: (e: { key: string }) => void = () => {};
    const context = {
      $: (id: string) => id === "rows" ? rows : id === "nw" ? now : { focus() {} },
      sel: null, cur: 0, op: "arr", N: 3, H: [{ t: 0 }, { t: 1 }, { t: 2 }], KRK_NEXT: { arr: events },
      draw() {}, history: { replaceState() {} }, location: { pathname: "/" },
      document: { querySelector: () => null }, setTimeout() {},
      addEventListener: (_: string, handler: typeof keydown) => { keydown = handler; },
    };
    runInNewContext(source, context);
    const click = (event: typeof events[number]) => rows.onclick!({ target: { closest: () => ({ classList: { contains: () => false }, dataset: { e: String(event.start), n: event.name } }) } });
    click(events[0]);
    assert.equal(context.cur, 1);
    click(events[1]);
    assert.equal(context.cur, 2);
    assert.equal(events.length, 2);
    click(events[1]);
    assert.equal(context.cur, 0);
    click(events[0]);
    keydown({ key: "Escape" });
    assert.equal(context.cur, 0);
  }
});

const hour = 3600000;
const clear: Conditions = { visibility: 9999, ceiling: null, wind: { direction: 250, speed: 5, gust: null, variable: false }, weather: [], temperature: 5, dewpoint: 1, rvr: [], cavok: true };
const fog: Partial<Conditions> = { visibility: 300, ceiling: 100, weather: ["FG"], cavok: false };
const snow: Partial<Conditions> = { visibility: 4000, weather: ["-SN"], cavok: false };
const gusts: Partial<Conditions> = { wind: { direction: 340, speed: 14, gust: 25, variable: false } };

function make(at: number, c: Partial<Conditions> = {}, alternatives: [string, number | null, Partial<Conditions>][] = [], op: Operation = "arrival"): EventHour {
  const config = configAt(defaultConfig, at);
  const full = { ...clear, ...c };
  const scenarios: Scenario[] = alternatives.map(([kind, probability, extra]) => {
    const conditions = { ...full, ...extra };
    return { kind, probability, conditions, arrival: assess(conditions, "arrival", config), departure: assess(conditions, "departure", config) };
  });
  const period = { start: "", end: "", conditions: full, scenarios, source: "TAF" as const, arrival: assess(full, "arrival", config), departure: assess(full, "departure", config) };
  return { at, source: "TAF", conditions: full, scenarios, outlook: passengerOutlook(period, op, "pl") };
}
const local = (day: number, h: number) => Date.parse(`2027-01-0${day}T${String(h).padStart(2, "0")}:00:00+01:00`);
/** Two days from noon on Saturday, 2 January 2027; `pick` says what an hour brings. */
const line = (now: number, pick: (at: number) => EventHour) =>
  Array.from({ length: 49 }, (_, i) => pick(i ? Math.floor(now / hour) * hour + i * hour : now));
const between = (a: number, b: number) => (at: number) => at + hour > a && at < b;

test("the same words for the same time as in the app", () => {
  for (const c of JSON.parse(readFileSync("tests/fixtures/when.json", "utf8"))) {
    assert.equal(when(c, c.now, "pl"), c.pl, c.note);
    assert.equal(whenLong(c, c.now, "pl"), c.plLong, c.note);
    assert.equal(when(c, c.now, "en"), c.en, c.note);
    assert.equal(whenLong(c, c.now, "en"), c.enLong, c.note);
  }
});

test("fog through midnight is one spell at any moment", () => {
  const during = between(local(2, 22), local(3, 6));
  for (const [day, h, m, label] of [[2, 21, 0, "Noc 22–6"], [2, 23, 40, "do 6:00"], [3, 0, 30, "do 6:00"]] as const) {
    const now = local(day, h) + m * 60000;
    const list = weatherEvents(line(now, (at) => make(at, during(at) ? fog : {})), "arrival", "pl", now);
    assert.equal(list.length, 1);
    assert.equal(when(list[0], now, "pl"), label);
    assert.deepEqual([list[0].kind, list[0].name, list[0].level, list[0].percent, list[0].end], ["fog", "Gęsta mgła", 4, null, local(3, 6)]);
  }
  const after = local(3, 6) + 60000;
  assert.deepEqual(weatherEvents(line(after, (at) => make(at, during(at) ? fog : {})), "arrival", "pl", after), []);
});

test("a break of an hour does not split a spell, two hours do", () => {
  const now = local(2, 12);
  const count = (...hours: number[]) => weatherEvents(line(now, (at) => make(at, hours.includes((at - now) / hour) ? snow : {})), "arrival", "pl", now).length;
  assert.equal(count(3, 4, 6, 7), 1);
  assert.equal(count(3, 4, 7, 8), 2);
  const hours = line(now, (at) => make(at, {}));
  const five = [make(now, snow), make(now + hour, {}), ...hours.slice(2)];
  // Five minutes without snow between two rows of the timeline.
  five.splice(1, 1, make(now + 55 * 60000, {}), make(now + hour, snow));
  assert.equal(weatherEvents(five, "arrival", "pl", now).length, 1);
});

test("a chance stays a chance, and its highest level is the level of the spell", () => {
  const now = local(2, 12), during = between(local(3, 1), local(3, 9));
  const [e] = weatherEvents(line(now, (at) => make(at, {}, during(at) ? [["TEMPO", 30, fog]] : [])), "arrival", "pl", now);
  assert.deepEqual([e.level, e.percent, e.percentIsMax, e.i, e.peak], [4, 30, false, 13, local(3, 1)]);
  assert.equal(`${e.percent}% ${saying(e, now, "pl")}`, "30% szans na gęstą mgłę między 1:00 a 9:00");
  assert.equal(`${e.percent}% ${saying({ ...e, of: "dense fog" }, now, "en")}`, "30% chance of dense fog between 1:00 and 9:00");
  assert.equal(e.text, "Jutro 1–9: 30% szans na gęstą mgłę");
  // Once it is expected for some of the time, a percentage would play it down.
  const sure = between(local(3, 4), local(3, 6));
  const [f] = weatherEvents(line(now, (at) => make(at, sure(at) ? fog : {}, during(at) && !sure(at) ? [["TEMPO", 30, fog]] : [])), "arrival", "pl", now);
  assert.deepEqual([f.level, f.percent, f.start, f.end], [4, null, local(3, 1), local(3, 9)]);
});

test("different weather at the same time takes separate rows", () => {
  const now = local(2, 12);
  const list = weatherEvents(line(now, (at) => make(at, between(now + 2 * hour, now + 5 * hour)(at) ? { ...snow, ...gusts } : {})), "arrival", "pl", now);
  assert.deepEqual(list.map((e) => e.kind).sort(), ["snow", "wind"]);
  assert.ok(list.some((e) => e.name === "Porywy wiatru"));
});

test("rows: none, and the three most serious of five in order of time", () => {
  const now = local(2, 12);
  assert.deepEqual(rows(weatherEvents(line(now, (at) => make(at)), "arrival", "pl", now), now), []);
  const at = (i: number, level: 2 | 3 | 4) => ({ i, start: now + i * hour, end: now + (i + 2) * hour, level });
  assert.deepEqual(rows([at(1, 2), at(5, 3), at(9, 2), at(13, 4), at(20, 2)], now).map((e) => e.i), [1, 5, 13]);
  // A later day never pushes out something from these two days.
  assert.deepEqual(rows([at(1, 2), at(5, 2), at(9, 2), { ...at(60, 3), i: -1 }], now).map((e) => e.i), [1, 5, 9]);
});

test("later days: from 50%, within 72 hours, always the highest chance", () => {
  const now = local(2, 12);
  const days = (f: (n: number) => [number, number, number] | null) => ({ from: now, hours: Array.from({ length: 200 }, (_, n) => f(n)) });
  const calm = line(now, (at) => make(at));
  const one = weatherEvents(calm, "arrival", "pl", now, days((n) => (n >= 55 && n < 60 ? [0, 0, n === 57 ? 75 : 55] : n >= 80 ? [90, 0, 0] : [49, 49, 49])));
  assert.equal(one.length, 1);
  assert.deepEqual([one[0].i, one[0].kind, one[0].percent, one[0].percentIsMax, when(one[0], now, "pl")], [-1, "snow", 75, true, "Pon."]);
  // Snow that goes on after the timeline is the same snow.
  const long = weatherEvents(line(now, (at) => make(at, at >= now + 40 * hour ? snow : {})), "arrival", "pl", now, days((n) => (n < 55 ? [0, 0, 60] : null)));
  assert.equal(long.length, 1);
  assert.deepEqual([long[0].i, long[0].percent, long[0].end], [40, null, now + 55 * hour]);
  assert.deepEqual(weatherEvents(calm, "arrival", "pl", now, null), []);
});

test("nights when the clock changes", () => {
  for (const [from, to, real] of [["2027-03-27T22:00:00+01:00", "2027-03-28T06:00:00+02:00", 7], ["2027-10-30T22:00:00+02:00", "2027-10-31T06:00:00+01:00", 9]] as const) {
    const a = Date.parse(from), z = Date.parse(to), now = a - 3 * hour;
    const list = weatherEvents(line(now, (at) => make(at, between(a, z)(at) ? fog : {})), "arrival", "pl", now);
    assert.equal(list.length, 1);
    assert.equal((list[0].end - list[0].start) / hour, real);
    assert.equal(when(list[0], now, "pl"), "Noc 22–6");
  }
});

test("no hazard is worse than the whole, and the worst one explains it", () => {
  const codes = ["FG", "BR", "-SN", "+SN", "TSRA", "VCTS", "FZRA", "-FZDZ", "+RA", "GR", "SQ", "PL", "FZFG", "BCFG", "VA", "DS", "FC", "+SHRA", "RETS"];
  const winds = [clear.wind, gusts.wind!, { direction: 250, speed: 30, gust: 52, variable: false }, { direction: 340, speed: 32, gust: null, variable: false }, null];
  for (const op of ["arrival", "departure"] as const)
    for (const a of ["", ...codes]) for (const b of ["", ...codes]) for (const wind of winds)
      for (const [visibility, ceiling] of [[9999, null], [1200, 800], [300, 100], [700, 300], [9999, 150]] as const)
        for (const temperature of [-2, 8]) {
          const c = { ...clear, cavok: false, wind, visibility, ceiling, temperature, dewpoint: temperature - 3, weather: [a, b].filter(Boolean) };
          const whole = assess(c, op, configAt(defaultConfig, local(2, 12))).level ?? 1;
          const list = hazards(c, op, local(2, 12));
          assert.equal(Math.max(1, ...list.map((x) => x.level)), whole, JSON.stringify([op, c, list]));
        }
});

test("a calm headline never comes with an expected hazard", () => {
  const h = make(local(3, 2), {}, [["TEMPO", null, fog]]);
  const [x] = hourHazards(h, "arrival");
  // A short spell counts as expected up to level 3, as in the headline.
  assert.deepEqual([x.level, x.expected, h.outlook.headline], [4, 3, 3]);
});

test("website event times are explicit in Polish and use the US clock in English", () => {
  const now = local(2, 12);
  const event = { i: 1, start: local(3, 3), end: local(3, 9) };
  assert.equal(when(event, now, "pl", true), "Jutro 3:00–9:00");
  assert.equal(when(event, now, "en", true), "Tomorrow 3AM–9AM");
  assert.equal(when({ ...event, start: local(3, 0), end: local(3, 12) }, now, "en", true), "Tomorrow 12AM–12PM");
  assert.equal(when({ ...event, start: local(3, 3) + 5 * 60000 }, now, "en", true), "Tomorrow 3:05AM–9AM");
  assert.equal(when(event, now, "en"), "Tomorrow 3–9", "the existing app event contract remains unchanged");
  const across = { i: 1, start: local(3, 0), end: local(5, 7) };
  assert.equal(when(across, now, "pl", true), "Nd. 0:00 do wt. 7:00");
  assert.equal(when(across, now, "en", true), "Sun 12AM to Tue 7AM");
});
