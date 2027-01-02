import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { deflateRawSync } from "node:zlib";
import { runInNewContext } from "node:vm";
import { assess, configAt, defaultConfig } from "../src/lib/weather/engine";
import { parseWarnings, warningsFor } from "../src/lib/weather/imgw";
import type { Conditions, Period } from "../src/lib/weather/model";
import { mosmixPeriods, parseMosmix, unzipSingle } from "../src/lib/weather/mosmix";
import { passengerOutlook } from "../src/lib/weather/presentation";

test("warning rows escape external warning names in text and attributes", () => {
  for (const template of ["nowa.html", "home.html"]) {
    const html = readFileSync(new URL(`../prototypes/claude/${template}`, import.meta.url), "utf8");
    const source = html.slice(html.indexOf("function list(){"), html.indexOf("const guideOf="));
    const row = { innerHTML: "", contains: () => false, removeAttribute: () => {} };
    const hero = { style: { setProperty: () => {} } };
    const go = { hidden: false };
    const context = {
      warned: () => [{ event: 'Mgła" onmouseover="alert(1)<img>', degree: 2 }],
      coming: () => [], sel: null, rowsKey: "", document: { activeElement: null },
      $: (id: string) => id === "rows" ? row : id === "hero" ? hero : go,
      low: (s: string) => s.toLowerCase(), until: () => "now", svg: () => "",
      IC: { warn: "", next: "" },
      esc: (s: string) => String(s).replace(/[&<>\"]/g, (c) => `&#${c.charCodeAt(0)};`),
    };
    runInNewContext(`${source}\nlist();`, context);
    assert.doesNotMatch(row.innerHTML, /onmouseover="|<img>/);
    assert.match(row.innerHTML, /&#34; onmouseover=&#34;alert\(1\)&#60;img&#62;/);
  }
});

const kml = readFileSync(new URL("./fixtures/mosmix-12566.kml", import.meta.url), "latin1");
const now = new Date("2026-12-27T11:20:00Z");
const with_ = (changes: Partial<Record<string, (number | null)[]>>) => {
  const data = parseMosmix(kml);
  // Hours 10–19 of the file, 27 December 20:00Z to 28 December 05:00Z.
  for (const [name, list] of Object.entries(changes))
    list!.forEach((v, i) => { data.values[name as "VV"]![10 + i] = v; });
  return mosmixPeriods(data, now, defaultConfig);
};
const at = (periods: Period[], iso: string) =>
  periods.find((p) => p.start === iso)!;

test("MOSMIX solid precipitation is water equivalent for the preceding hour, not snow depth", () => {
  const data = parseMosmix(kml);
  data.values.RRS1c![10] = 9;
  data.values.RRS1c![11] = 1.2;
  data.values.ww![10] = 71;
  const period = at(mosmixPeriods(data, now, defaultConfig), "2026-12-27T20:00:00.000Z");
  assert.deepEqual(period.conditions.solidPrecipitation, {
    from: "2026-12-27T20:00:00.000Z", to: "2026-12-27T21:00:00.000Z", waterMm: 1.2,
  });
  assert.equal(period.conditions.snowfallCm, null);
  assert.ok(!period.arrival.reasons.includes("heavySnow"));
  assert.ok(period.arrival.reasons.includes("snow"));
  data.time[11] = new Date(Date.parse(data.time[11]) + 3600000).toISOString();
  assert.equal(at(mosmixPeriods(data, now, defaultConfig), "2026-12-27T20:00:00.000Z").conditions.solidPrecipitation, null);
});

function zip(text: string) {
  const body = deflateRawSync(Buffer.from(text, "latin1"));
  const local = Buffer.alloc(30), central = Buffer.alloc(46), end = Buffer.alloc(22);
  local.writeUInt32LE(0x04034b50, 0);
  central.writeUInt32LE(0x02014b50, 0);
  central.writeUInt16LE(8, 10);
  central.writeUInt32LE(body.length, 20);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt32LE(30 + body.length, 16);
  return Buffer.concat([local, body, central, end]);
}

test("the DWD archive is unpacked, a damaged one is refused", () => {
  assert.equal(unzipSingle(zip(kml)), kml);
  assert.throws(() => unzipSingle(Buffer.from("<html>error</html>")));
  assert.throws(() => parseMosmix(kml.replace("12566", "12565")));
});

test("48 hours of DWD data with converted units", () => {
  const periods = with_({ TTT: [271.15], FF: [10], VV10: [5], VV: [12000], Neff: [40] });
  assert.equal(periods.length, 49);
  const { conditions } = at(periods, "2026-12-27T20:00:00.000Z");
  assert.equal(conditions.temperature, -2);
  assert.equal(conditions.wind?.speed, 19);
  assert.equal(conditions.visibility, 12000);
  assert.equal(conditions.cloudCover, 40);
  assert.throws(() => mosmixPeriods(parseMosmix(kml), new Date("2026-12-28T09:00:00Z"), defaultConfig));
});

test("a 30–49% chance of fog stays below the headline, for the whole spell", () => {
  const periods = with_({
    VV10: [20, 31, 47, 38, 12], VV: [6000, 900, 3000, 4000, 6000],
    N05: [0, 0, 0, 0, 0], TTT: [275, 275, 275, 275, 275], ww: [0, 61, 0, 0, 0],
  });
  for (const hour of ["21", "22", "23"]) {
    const p = at(periods, `2026-12-27T${hour}:00:00.000Z`);
    assert.equal(p.scenarios[0].probability, 40);
    assert.deepEqual(p.scenarios[0].conditions.weather, ["FG"]);
    // The main version never says fog while its own chance is below 50%.
    assert.ok(p.conditions.visibility! >= 1000);
  }
  assert.equal(at(periods, "2026-12-27T20:00:00.000Z").scenarios.length, 0);
  const outlook = passengerOutlook(at(periods, "2026-12-27T22:00:00.000Z"), "arrival", "pl");
  assert.deepEqual(outlook, {
    level: 3, headline: 1, chance: 40, tone: "chance",
    message: "Pogoda raczej nie utrudni lądowania.",
  });
});

test("from 50% fog is the main version", () => {
  const p = at(with_({ VV10: [55], VV: [2500], TTT: [270], N05: [0] }), "2026-12-27T20:00:00.000Z");
  assert.equal(p.conditions.visibility, 999);
  assert.ok(p.conditions.weather.includes("FZFG"));
  assert.equal(p.arrival.level, 3);
  assert.equal(p.scenarios.length, 0);
});

test("cloud below 500 ft marks arrivals only", () => {
  const p = at(with_({ N05: [70], VV10: [5], VV: [8000], TTT: [280], ww: [0], FF: [3], FX1: [6] }), "2026-12-27T20:00:00.000Z");
  assert.equal(p.conditions.ceiling, 500);
  assert.equal(p.arrival.level, 2);
  assert.equal(p.departure.level, 1);
});

const warning = (extra: object) => ({
  nazwa_zdarzenia: "Oblodzenie", stopien: "1", teryt: ["1206"],
  obowiazuje_od: "2026-12-27 18:00:00", obowiazuje_do: "2026-12-28 10:00:00", ...extra,
});

test("IMGW warnings: district, relevant events, local time", () => {
  const list = parseWarnings([
    warning({}), warning({}), warning({ teryt: ["1210"] }),
    warning({ nazwa_zdarzenia: "Silny mróz" }), warning({ obowiazuje_do: "?" }), null,
  ]);
  assert.deepEqual(list, [{
    event: "Oblodzenie", degree: 1,
    from: "2026-12-27T17:00:00.000Z", to: "2026-12-28T09:00:00.000Z",
  }]);
  assert.deepEqual(parseWarnings({ message: "brak" }), []);
  const at = (iso: string, locale: "pl" | "en" = "pl") => warningsFor({ warnings: list }, locale, Date.parse(iso));
  assert.equal(at("2026-12-27T11:20:00Z")[0].event, "Oblodzenie");
  assert.equal(at("2026-12-27T11:20:00Z", "en")[0].event, "Icy surfaces");
  // An expired warning is gone at once.
  assert.deepEqual(at("2026-12-28T09:00:00Z"), []);
  assert.deepEqual(warningsFor({}, "pl", Date.now()), []);
});

test("category II limits apply by forecast hour, from 21 January 2027", () => {
  const level = (at: string, visibility: number, ceiling: number | null, config = defaultConfig) =>
    assess({
      visibility, ceiling, wind: null, weather: ["FG"], temperature: 4,
      dewpoint: 4, rvr: [], cavok: false,
    } as Conditions, "arrival", configAt(config, at)).level;
  const before = "2027-01-20T23:00:00Z", after = "2027-01-21T00:00:00Z";
  assert.equal(level(before, 400, null), 4);
  assert.equal(level(after, 400, null), 3);
  assert.equal(level(after, 299, null), 4);
  assert.equal(level(before, 9999, 100), 4);
  assert.equal(level(after, 9999, 100), 3);
  assert.equal(level(after, 9999, 99), 4);
  assert.equal(level(after, 400, null, { ...defaultConfig, cat2From: "off" }), 4);
});

test("IMGW warnings keep their full text and the worst one comes first", () => {
  const text = "  Prognozuje się  zamarzanie mokrej nawierzchni dróg i chodników. Ślisko! ";
  const list = parseWarnings([warning({ tresc: text }), warning({ nazwa_zdarzenia: "Gęsta mgła", stopien: "2", tresc: 5 })]);
  const shown = warningsFor({ warnings: list }, "en", Date.parse("2026-12-27T11:20:00Z"));
  assert.deepEqual(shown.map((w) => [w.event, w.degree, w.text]), [["Dense fog", 2, ""], ["Icy surfaces", 1, text.trim()]]);
});
