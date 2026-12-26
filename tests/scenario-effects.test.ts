import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";

const context: Record<string, unknown> = {};
runInNewContext(readFileSync("public/claude-preview/grafika.js", "utf8"), context);
const gfx = context.Grafika as {
  scenarioEffect: (base: object, variant: object | null) => { mode: string; fog: number; rain: number; snow: number; cloud: number; storm: number } | null;
  scenarioProgress: (seconds: number, mode: string, reduced: boolean) => { strength: number; travel: number; active: boolean };
};
const clear = { visibility: 9999, ceiling: 5000, weather: [] };
const variant = (weather: string[], kind = "TEMPO", probability: number | null = null) => ({
  k: kind, p: probability, c: { visibility: 500, ceiling: 300, weather },
});

test("alternative effects require explicitly forecast local weather", () => {
  assert.equal(gfx.scenarioEffect(clear, null), null);
  assert.equal(gfx.scenarioEffect({ ...clear, visibility: null }, variant(["FG"])), null);
  const visibilityOnly = gfx.scenarioEffect(clear, { k: "TEMPO", p: null, c: { ...clear, visibility: 500 } });
  assert.equal(visibilityOnly, null);
  for (const code of ["VCFG", "REFG"]) {
    const effect = gfx.scenarioEffect(clear, { k: "TEMPO", p: null, c: { ...clear, visibility: 500, weather: [code] } });
    assert.equal(effect, null, code);
  }
  assert.equal(gfx.scenarioEffect(clear, variant(["FG"]))?.fog, .75);
  assert.equal(gfx.scenarioEffect(clear, variant(["BR"]))?.fog, .32);
  assert.equal(gfx.scenarioEffect(clear, variant(["RA"]))?.rain, .7);
  assert.equal(gfx.scenarioEffect(clear, variant(["SN"]))?.snow, .7);
  const storm = gfx.scenarioEffect(clear, { k: "TEMPO", p: null, c: { ...clear, weather: ["TS"] } });
  assert.equal(storm?.storm, 1);
  assert.equal(storm?.fog, 0);
  assert.equal(gfx.scenarioEffect(clear, { k: "TEMPO", p: null, c: { ...clear, weather: ["VCTS"] } }), null);
  assert.equal(gfx.scenarioEffect(clear, variant(["FZRA"]))?.rain, .7);
  assert.equal(gfx.scenarioEffect(clear, variant(["SHSN"]))?.snow, .7);
});

test("PROB, TEMPO and BECMG retain their separate meanings", () => {
  const p30 = gfx.scenarioEffect(clear, variant(["FG"], "TEMPO", 30));
  const p40 = gfx.scenarioEffect(clear, variant(["FG"], "TEMPO", 40));
  assert.equal(p30?.mode, "prob");
  assert.equal(p30?.fog, p40?.fog, "probability is not animation intensity or duration");
  assert.equal(gfx.scenarioEffect(clear, variant(["FG"]))?.mode, "tempo");
  assert.equal(gfx.scenarioEffect(clear, variant(["FG"], "BECMG"))?.mode, "becmg");
  const fog = { ...clear, visibility: 500, weather: ["FG"] };
  assert.equal(gfx.scenarioEffect(fog, { k: "BECMG", p: null, c: clear })?.mode, "becmg");
});

test("animation is bounded, independent of probability, and respects reduced motion", () => {
  assert.equal(gfx.scenarioProgress(0, "tempo", false).strength, 0);
  assert.ok(gfx.scenarioProgress(6, "tempo", false).strength > .9);
  assert.equal(gfx.scenarioProgress(20, "tempo", false).active, false);
  assert.equal(gfx.scenarioProgress(20, "tempo", false).strength, 0);
  const reduced = gfx.scenarioProgress(0, "prob", true);
  assert.equal(reduced.active, false);
  assert.equal(reduced.strength, .22);
  assert.equal(gfx.scenarioProgress(300, "prob", true).strength, reduced.strength);
});
