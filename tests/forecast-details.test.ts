import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { assess } from "../src/lib/weather/engine";
import { withModelTemperature } from "../src/lib/weather/forecast";
import type { Conditions, Period } from "../src/lib/weather/model";
import { observation } from "../src/lib/weather/parse";
import { visibilityTrend } from "../src/lib/weather/visibility-trend";

const metar = (text: string) =>
  observation(`METAR EPKK 271030Z ${text}`, "2026-12-27T10:30:00Z").conditions;

test("a ceiling from the METAR trend is not the current ceiling", () => {
  assert.equal(metar("25005KT 9999 BKN012 08/06 Q1010 TEMPO 0400 FG OVC000").ceiling, 1200);
  assert.equal(metar("25005KT 0200 FG OVC000 08/08 Q1010").ceiling, 0);
});

test("METAR wind shear counts only for the current report", () => {
  assert.equal(metar("25015KT 9999 SCT030 08/06 Q1010 WS ALL RWY").windShear, true);
  assert.equal(metar("25015KT 9999 SCT030 08/06 Q1010 WS R25").windShear, true);
  assert.ok(!metar("25015KT 9999 SCT030 08/06 Q1010").windShear);
});

const rain: Conditions = {
  visibility: 6000, ceiling: 1000, wind: null, weather: ["-RA"],
  temperature: null, dewpoint: null, rvr: [], cavok: false,
};
const period = (conditions: Conditions): Period => ({
  start: "2026-12-27T21:00:00.000Z", end: "2026-12-27T22:00:00.000Z",
  conditions,
  arrival: assess(conditions, "arrival"),
  departure: assess(conditions, "departure"),
  scenarios: [],
}) as unknown as Period;

test("model temperature brings de-icing back to airport forecast hours", () => {
  const model = (temperature: number) => [period({ ...rain, temperature, dewpoint: temperature - 1 })];
  assert.ok(!period(rain).departure.reasons.includes("deicing"));
  for (const [temperature, deicing] of [[1.9, true], [3.1, true], [3.6, false]] as const) {
    const [hour] = withModelTemperature([period(rain)], model(temperature));
    assert.equal(hour.departure.reasons.includes("deicing"), deicing, String(temperature));
    assert.deepEqual(hour.arrival, period(rain).arrival);
  }
});

test("small changes of low values show a trend, small changes of high values do not", () => {
  const at = (minutes: number) => new Date(Date.parse("2026-12-27T10:30:00Z") - minutes * 60000).toISOString();
  const trend = (values: number[]) => {
    const history = values.map((visibility, i) => ({
      ...observation("METAR EPKK 271030Z 25005KT 9999 SCT030 08/06 Q1010", at((values.length - 1 - i) * 30)),
      at: at((values.length - 1 - i) * 30),
      conditions: { ...rain, visibility },
    }));
    return visibilityTrend(history, history.at(-1)!, "2026-12-27T10:35:00Z");
  };
  const low = trend([500, 400, 300]), high = trend([5200, 5100, 5000]);
  assert.equal(low?.direction, "worsening");
  assert.equal(high?.direction, "steady");
});

test("ads.txt names the AdSense publisher and skips the page redirect", () => {
  assert.ok(existsSync("public/ads.txt"));
  assert.match(readFileSync("public/ads.txt", "utf8"), /^google\.com, pub-\d{16}, DIRECT, f08c47fec0942fa0\s*$/);
  assert.match(readFileSync("src/proxy.ts", "utf8"), /matcher:.*ads\.txt/);
});

test("both home pages name low cloud, heavy snow and nearby storms correctly", () => {
  const context: Record<string, unknown> = {};
  runInNewContext(readFileSync("public/claude-preview/grafika.js", "utf8"), context);
  for (const [file, cloud, snow, storm] of [
    ["nowa", "bardzo niskie chmury i zamglenie", "intensywny śnieg", "burza w okolicy"],
    ["home", "very low cloud and mist", "heavy snow", "a thunderstorm nearby"],
  ] as const) {
    const lines = readFileSync(`prototypes/claude/${file}.html`, "utf8").split("\n")
      .filter((line) => ["const P=", "const has=", "function phrase(", "function calm("].some((p) => line.startsWith(p)));
    const phrase = runInNewContext(`(function(){const W=Grafika;${lines.join("\n")};return phrase})()`, context) as
      (conditions: object, assessment: object) => string;
    assert.equal(phrase({ visibility: 1400, ceiling: 100, weather: ["BR"] }, { reasons: ["veryLowCeiling", "reducedVisibility"] }), cloud);
    assert.equal(phrase({ visibility: 3000, weather: ["+SN"] }, { reasons: ["snow"] }), snow);
    assert.equal(phrase({ visibility: 9999, weather: ["VCTS"] }, { reasons: ["thunderstorm"] }), storm);
  }
});
