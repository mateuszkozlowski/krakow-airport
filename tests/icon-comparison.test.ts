import { test } from "node:test";
import assert from "node:assert/strict";
import { compareIcon, type IconRun } from "../src/lib/weather/icon-comparison";
import type { ComparisonRecord, MosmixArchive } from "../src/lib/weather/mosmix-comparison";
import { wmoSnow } from "../src/lib/weather/snow-status";
import { observation } from "../src/lib/weather/parse";
const target = "2026-12-27T12:00:00.000Z";
const row: ComparisonRecord = { recordedAt: "2026-12-27T08:30:00.000Z", observedAt: null, observedVisibility: null, tafIssueAt: null, tafFetchedAt: null, forecasts: [{lead:3,target,taf:null}] };
const icon: IconRun = {model:"icon_eu",provider:"fixture",issued:null,fetchedAt:"2026-12-27T08:29:00.000Z",recordedAt:"2026-12-27T08:30:00.000Z",latitude:50.08,longitude:19.77,time:[target],values:{temperatureC:[4],dewpointC:[2],visibilityM:[800],weatherCode:[71],snowfallCm:[null],precipitationMm:[null]}};
const mosmix: MosmixArchive = {issued:"2026-12-27T06:00:00.000Z",fetchedAt:"2026-12-27T08:20:00.000Z",recordedAt:"2026-12-27T08:30:00.000Z",time:[target],values:{TTT:[278.15],Td:[276.15],VV:[2000]}};
const obs = observation("EPKK 271200Z 09003KT 0800 BR BKN004 04/02 Q1015",target);
const later = Date.parse("2026-12-27T13:00:00.000Z");
test("ICON and MOSMIX are compared on the same recorded hours without hindsight", () => {
  const [s] = compareIcon([row],[icon],[mosmix],[obs],later);
  assert.deepEqual(s.temperature,{samples:1,iconMaeC:0,mosmixMaeC:1});
  assert.deepEqual(s.dewpoint,{samples:1,iconMaeC:0,mosmixMaeC:1});
  assert.equal(s.visibilityBelow1000.samples,1);
  assert.equal(s.visibilityBelow1000.icon.hits,1);
  assert.equal(s.visibilityBelow1000.mosmix.misses,1);
  const after = {...icon,recordedAt:"2026-12-27T09:00:00.000Z",fetchedAt:"2026-12-27T09:00:00.000Z"};
  assert.equal(compareIcon([row],[after],[mosmix],[obs],later)[0].temperature.samples,0);
  const future = {...icon,issued:"2026-12-27T08:45:00.000Z"};
  assert.equal(compareIcon([row],[future],[mosmix],[obs],later)[0].temperature.samples,0);
  assert.equal(compareIcon([row],[icon],[mosmix],[obs],Date.parse(target))[0].temperature.samples,0);
  assert.equal(compareIcon([row,row],[icon],[mosmix],[obs],later)[0].temperature.samples,1);
});
test("missing visibility is missing, never a clear forecast", () => {
  const missing = {...icon,values:{...icon.values,visibilityM:[null]}};
  const [s] = compareIcon([row],[missing],[mosmix],[obs],later);
  assert.equal(s.temperature.samples,1);
  assert.equal(s.visibilityBelow1000.samples,0);
});
test("snow scores only snow observed at the airport, not drifting snow or invented probabilities", () => {
  const snow = observation("EPKK 271200Z 09003KT 4000 -SN BKN004 04/02 Q1015", target);
  const snowMosmix = {...mosmix, values:{...mosmix.values,ww:[2]}};
  const s = compareIcon([row],[icon],[snowMosmix],[snow],later)[0].snowObserved;
  assert.equal(s.samples,1); assert.equal(s.observedSnow,1);
  assert.equal(s.icon.hits,1); assert.equal(s.mosmix.misses,1);
  assert.equal(compareIcon([row],[icon],[snowMosmix],[snow],later)[0].snowWithTafAny.samples,0);
  const withTaf = {...row, forecasts: [{lead:3 as const,target,taf:null,tafSnowAny:true}]};
  const paired = compareIcon([withTaf],[icon],[snowMosmix],[snow],later)[0].snowWithTafAny;
  assert.equal(paired.samples,1); assert.equal(paired.taf.hits,1); assert.equal(paired.icon.hits,1); assert.equal(paired.mosmix.misses,1);
  const blowing = observation("EPKK 271200Z 09003KT 4000 BLSN BKN004 04/02 Q1015", target);
  assert.equal(compareIcon([row],[icon],[snowMosmix],[blowing],later)[0].snowObserved.samples,0);
});

test("thunderstorm and hail codes do not prove snow is absent", () => {
  assert.equal(wmoSnow(95), null);
  assert.equal(wmoSnow(89), null);
  assert.equal(wmoSnow(75), true);
  assert.equal(wmoSnow(63), false);
});
