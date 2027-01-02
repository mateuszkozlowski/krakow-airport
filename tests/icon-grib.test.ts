import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { iconPoint, type IconVariable } from "../src/lib/weather/icon-grib";

const issued = "2027-01-02T15:00:00.000Z";
const cases: [string, IconVariable, number][] = [
  ["icon-eu-t2m.grib2", "T_2M", 275.7064666748047],
  ["icon-eu-td2m.grib2", "TD_2M", 272.3327941894531],
  ["icon-eu-ww.grib2", "WW", 3],
];
test("DWD native ICON-EU grid and CCSDS decoding match independent ecCodes results", () => {
  for (const [file, variable, expected] of cases) {
    const bytes = readFileSync(new URL(`./fixtures/${file}`, import.meta.url));
    assert.equal(iconPoint(bytes, variable, issued, 6), expected);
    assert.throws(() => iconPoint(bytes, variable, issued, 7));
    assert.throws(() => iconPoint(bytes, variable, "2027-01-02T12:00:00.000Z", 6));
    const damaged = Buffer.from(bytes); damaged[83] ^= 1;
    assert.throws(() => iconPoint(damaged, variable, issued, 6));
  }
});
