import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";

const context: Record<string, unknown> = {};
runInNewContext(readFileSync("public/claude-preview/grafika.js", "utf8"), context);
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
      file === "nowa" ? "gęstą mgłę i śnieg z deszczem" : "dense fog, and rain and snow",
    );
  }
});

test("same-risk fog variants keep a real visibility change and ignore missing values", () => {
  for (const [file, changed] of [["nowa", "30% szans na jeszcze gęstszą mgłę"], ["home", "30% chance of even denser fog"]] as const) {
    const html = readFileSync(`prototypes/claude/${file}.html`, "utf8");
    const lines = ["const P=", "const has=", "function phrase(", "function calm(", "const visibilityChanged="]
      .map((prefix) => html.split("\n").find((line) => line.startsWith(prefix)));
    assert.ok(lines.every(Boolean), file);
    const whySource = html.slice(html.indexOf("function why("), html.indexOf("\nconst IC="));
    const why = runInNewContext(
      `(function(){const W=Grafika,op='arr',cur=1,ok=()=>false,cap=s=>s[0].toUpperCase()+s.slice(1),dot=s=>s?cap(s)+'.':'',when=()=>'',fog=s=>/mgła|fog/.test(s),svg=()=>'',IC={warn:''};${lines.join("\n")}\n${whySource};return why})()`,
      context,
    ) as (period: object, risk: object) => string;
    const assessment = { level: 4, reasons: ["veryLowVisibility"] };
    const period = { c: { visibility: 150, weather: ["FG"] }, arr: assessment, src: "T", model: { arr: {} } };
    const variant = { c: { visibility: 100, weather: ["FG"] }, arr: assessment, k: "TEMPO", p: 30 };
    assert.ok(why(period, { l: 4, m: variant }).includes(changed));
    assert.doesNotMatch(why(period, { l: 4, m: { ...variant, c: { ...variant.c, visibility: null } } }), /30%/);
  }
});
