import { test } from "node:test";
import assert from "node:assert/strict";
import { airportReports, readMetar, readTaf, weatherName } from "../src/lib/weather/reports";
import type { Snapshot } from "../src/lib/weather/model";

const now = Date.parse("2026-12-30T04:40:00Z");
const plain = (s: string) => s.replaceAll("\u00a0", " ");
const rows = (raw: string, locale: "pl" | "en" = "pl") => Object.fromEntries(readMetar(raw, now, locale)!.rows.map(([k, v]) => [k, plain(v)]));

test("METAR in plain words keeps the runway range apart from the visibility", () => {
  const r = rows("METAR EPKK 300430Z 04003KT 0200 R25/0350U FZFG VV001 M02/M02 Q1024");
  assert.deepEqual(r, {
    Zjawiska: "marznąca mgła", "Widzialność": "200 m", "Na pasie 25": "350 m, poprawia się",
    Chmury: "niebo niewidoczne, widać w górę na 30 m", Wiatr: "północno-wschodni, 6 km/h",
    Temperatura: "−2 °C, punkt rosy −2 °C", "Ciśnienie": "1024 hPa",
  });
  const e = rows("SPECI EPKK 300430Z 25020G35KT 220V280 9999 -SHRA FEW012 BKN030CB M00/M01 Q0998 NOSIG", "en");
  assert.equal(e.Visibility, "10 km or more");
  assert.equal(e.Wind, "west, 37 km/h, gusts up to 65 km/h");
  assert.equal(e.Weather, "light rain showers");
  assert.match(e.Cloud, /most of the sky/);
  assert.match(e.Temperature, /^0 °C/);
});

test("missing values are named, not invented", () => {
  const r = rows("METAR EPKK 300430Z AUTO /////KT //// // ////// ///// Q////");
  assert.equal(r["Widzialność"], "nie podano");
  assert.equal(r.Wiatr, "nie podano");
  assert.equal(r.Temperatura, undefined);
  assert.equal(readMetar("METAR EPKK 300430Z NIL", now, "pl")!.rows.length, 0);
  assert.equal(readMetar("not a report", now, "pl"), null);
  assert.equal(weatherName("XX", "pl"), null);
});

test("a report from 31 December stays in the old year on 1 January", () => {
  const night = Date.parse("2027-01-01T00:10:00Z");
  assert.equal(readMetar("METAR EPKK 312330Z 00000KT CAVOK 01/00 Q1020", night, "pl")!.at, Date.parse("2026-12-31T23:30:00Z"));
  assert.equal(readTaf("TAF EPKK 312330Z 0100/0124 25010KT CAVOK", night, "pl")!.end, Date.parse("2027-01-02T00:00:00Z"));
});

test("TAF changes keep their kind and chance", () => {
  const t = readTaf("TAF EPKK 300230Z 3003/3103 25008KT 9999 BKN030 PROB30 TEMPO 3004/3008 0300 FG VV001 BECMG 3010/3012 CAVOK", now, "pl")!;
  assert.equal(t.lines.length, 3);
  assert.equal(t.lines[1][0], "Chwilami od 5:00 do 9:00, 30% szans");
  assert.match(plain(t.lines[1][1]), /^Mgła, widzialność 300 m/);
  assert.equal(t.lines[2][0], "Zmiana między 11:00 a 13:00");
  assert.equal(readTaf("TAF AMD EPKK 300230Z 3003/3103 CNL", now, "pl")!.note, "Prognoza odwołana");
});

test("the list has no duplicates, old or expired reports", () => {
  const o = (raw: string, at: string) => ({ raw, at }) as Snapshot["history"][number];
  const latest = o("METAR EPKK 300430Z 25008KT CAVOK 04/01 Q1020", "2026-12-30T04:30:00Z");
  const r = airportReports({
    observed: latest,
    history: [o("METAR EPKK 292000Z 25008KT CAVOK 04/01 Q1020", "2026-12-29T20:00:00Z"), o("METAR EPKK 300400Z 25008KT CAVOK 04/01 Q1020", "2026-12-30T04:00:00Z"), latest],
    taf: { raw: "TAF EPKK 290230Z 2903/3003 25008KT CAVOK", issued: "", end: "" },
  } as unknown as Snapshot, "pl", now);
  assert.deepEqual(r.metar.map((m) => m.at), [Date.parse("2026-12-30T04:30:00Z"), Date.parse("2026-12-30T04:00:00Z")]);
  assert.equal(r.taf, null);
});
