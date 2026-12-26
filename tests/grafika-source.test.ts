import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";

// Exercise the actual browser renderer, not only its TypeScript counterpart.
test("runway scene does not substitute RVR for prevailing visibility", () => {
  const context: Record<string, unknown> = {};
  runInNewContext(readFileSync("public/claude-preview/grafika.js", "utf8"), context);
  const renderer = context.Grafika as { scene: (c: unknown) => { known: boolean; v: number; cloud: number } };
  const weather = { visibility: 7000, rvr: 300, ceiling: null, weather: [], wind: null };
  const scene = renderer.scene(weather);
  assert.equal(scene.known, true);
  assert.equal(scene.v, 7000);
  assert.equal(scene.cloud, .5);
  assert.equal(renderer.scene({ ...weather, visibility: null }).known, false);
  assert.equal(renderer.scene({ ...weather, weather: ["MIFG"] }).v, 7000);
});
