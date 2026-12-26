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
  assert.ok(gfx.scenarioProgress(5, "tempo", false).strength > .9);
  assert.equal(gfx.scenarioProgress(20, "tempo", false).active, false);
  assert.equal(gfx.scenarioProgress(20, "tempo", false).strength, 0);
  const reduced = gfx.scenarioProgress(0, "prob", true);
  assert.equal(reduced.active, false);
  assert.equal(reduced.strength, .22);
  assert.equal(gfx.scenarioProgress(300, "prob", true).strength, reduced.strength);
});


test("temporary weather moves across the scene before clearing", () => {
  const start = gfx.scenarioProgress(.2, "tempo", false);
  const middle = gfx.scenarioProgress(5.2, "tempo", false);
  const end = gfx.scenarioProgress(10.2, "tempo", false);
  assert.equal(start.travel, 0);
  assert.ok(middle.travel > .45 && middle.travel < .55);
  assert.equal(end.travel, 1);
  assert.equal(end.strength, 0);
  assert.equal(end.active, false);
});

test("forecast descriptions include local precipitation without inventing nearby rain", () => {
  for (const [file, rain, drizzle, fog] of [
    ["nowa", "gęstą mgłę i deszcz", "marznącą mżawkę i gęstą mgłę", "gęstą mgłę"],
    ["home", "dense fog and rain", "freezing drizzle and dense fog", "dense fog"],
  ] as const) {
    const html = readFileSync(`prototypes/claude/${file}.html`, "utf8");
    const lines = ["const P=", "const has=", "function phrase(", "function calm("]
      .map((prefix) => html.split("\n").find((line) => line.startsWith(prefix)));
    assert.ok(lines.every(Boolean), file);
    const phrase = runInNewContext(
      `(function(){const W=Grafika;${lines.join("\n")};return phrase})()`,
      context,
    ) as (conditions: object, assessment: object, accusative: number) => string;
    const reasons = { reasons: ["veryLowVisibility"] };
    assert.equal(phrase({ visibility: 400, weather: ["FG", "RA"] }, reasons, 1), rain);
    assert.equal(phrase({ visibility: 400, weather: ["FG", "FZDZ"] }, { reasons: ["freezingRain", "veryLowVisibility"] }, 1), drizzle);
    assert.equal(phrase({ visibility: 400, weather: ["FG", "VCRA"] }, reasons, 1), fog);
    assert.equal(
      phrase({ visibility: 400, weather: ["FG", "RA", "SN"] }, reasons, 1),
      file === "nowa" ? "gęstą mgłę, deszcz i śnieg" : "dense fog, rain and snow",
    );
  }
});
