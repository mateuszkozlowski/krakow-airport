import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { observation } from "../src/lib/weather/parse";
import { assess } from "../src/lib/weather/engine";
import { parseWarnings, warningHeadline } from "../src/lib/weather/imgw";

const levels = (weather: string, wind = "25008KT") => {
  const c = observation(`EPKK 271100Z ${wind} 6000 ${weather} BKN020 06/02 Q1010`, "2026-12-27T11:00:00Z").conditions;
  return [assess(c, "arrival").level, assess(c, "departure").level];
};

test("rare weather codes from a METAR raise the level", () => {
  for (const [weather, level] of [
    ["GR", 3], ["+SHRAGR", 3], ["TSRAGR", 3], ["SHGS", 2], ["SQ", 3], ["+FC", 4], ["VCFC", 3],
    ["FZUP", 4], ["FZRA", 4], ["-FZRA", 3], ["-FZDZ", 3], ["TSFZRA", 4], ["-PL", 2], ["PL", 3], ["-SN", 2], ["+SN", 3], ["-SN DRSN", 2],
    ["BLSN", 2], ["VA", 4], ["+DS", 3], ["VCTS", 2], ["-RA", 1], ["+RA", 2],
  ] as const) assert.deepEqual(levels(weather), [level, level], weather);
});
test("fog patches, snow with crosswind and small hail are not underrated", () => {
  const at = (rest: string) => {
    const c = observation(`EPKK 271100Z ${rest} Q1010`, "2026-12-27T11:00:00Z").conditions;
    return [assess(c, "arrival").level, assess(c, "departure").level];
  };
  assert.deepEqual(at("24008KT 0600 R25/P2000 FG SCT001 05/05"), [2, 2]);
  assert.deepEqual(at("34018G26KT 5000 SN BKN020 M01/M02"), [3, 3]);
  assert.deepEqual(at("34018G26KT 9999 BKN020 05/02"), [2, 2]);
  assert.deepEqual(at("24008KT 5000 SHGS BKN020 02/01"), [2, 3]);
});
test("nearby and recent weather is not treated as weather at the airport", () => {
  for (const weather of ["VCSH", "VCFG", "VCBLSN", "RETSRA", "RESN", "REFZRA"])
    assert.deepEqual(levels(weather), [1, 1], weather);
});
test("gusts count even when the average wind is moderate", () => {
  assert.deepEqual(levels("BR", "26020G38KT"), [1, 1]);
  assert.deepEqual(levels("BR", "26025G42KT"), [2, 2]);
  assert.deepEqual(levels("BR", "26030G52KT"), [3, 3]);
  assert.deepEqual(levels("BR", "34015G31KT"), [3, 3]);
});
test("both home pages describe intensity and mixed precipitation in plain words", () => {
  const context: Record<string, unknown> = {};
  runInNewContext(readFileSync("public/claude-preview/grafika.js", "utf8"), context);
  const fall = (context.Grafika as { fall: (w: string[], en: number, acc?: number) => { storm: string; items: string[] } }).fall;
  const say = (w: string, en: number, acc = 0) => { const f = fall(w.split(" "), en, acc); return [f.storm, ...f.items].filter(Boolean).join(" + "); };
  for (const [w, pl, en] of [
    ["-SN", "słaby śnieg", "light snow"], ["+SN", "intensywny śnieg", "heavy snow"],
    ["-SHSN", "przelotny śnieg", "snow showers"], ["RASN", "śnieg z deszczem", "rain and snow"],
    ["GR", "grad", "hail"], ["PL", "deszcz lodowy", "ice pellets"],
    ["+TSRAGR", "burza z gradem i ulewą", "a thunderstorm with hail and heavy rain"],
    ["+TSSN", "burza z intensywnym śniegiem", "a thunderstorm with heavy snow"],
    ["BLSN", "zamieć śnieżna", "blowing snow"], ["VCSH", "", ""], ["RERA", "", ""],
  ]) { assert.equal(say(w, 0), pl, w); assert.equal(say(w, 1), en, w); }
  assert.equal(say("TSGR", 0, 1), "burzę z gradem");
});
test("a level 2 warning replaces a reassuring headline only in its hours", () => {
  const warnings = parseWarnings([
    { nazwa_zdarzenia: "Burze z gradem", stopien: "2", teryt: ["1206"], obowiazuje_od: "2026-07-01 14:00:00", obowiazuje_do: "2026-07-01 20:00:00" },
    { nazwa_zdarzenia: "Silny wiatr", stopien: "1", teryt: ["1206"], obowiazuje_od: "2026-07-01 08:00:00", obowiazuje_do: "2026-07-02 20:00:00" },
  ]);
  const at = (iso: string, locale: "pl" | "en" = "pl") => warningHeadline({ warnings }, locale, Date.parse(iso), Date.parse(iso) + 3600000);
  assert.equal(at("2026-07-01T10:00:00Z"), null);
  assert.equal(at("2026-07-01T12:00:00Z"), "IMGW ostrzega przed burzami z gradem");
  assert.equal(at("2026-07-01T12:00:00Z", "en"), "Polish weather service warns of thunderstorms with hail");
  assert.equal(at("2026-07-01T18:00:00Z"), null);
});
