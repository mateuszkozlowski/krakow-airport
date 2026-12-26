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

test("runway scene uses prevailing visibility, cloud base and actual local weather", () => {
  const context: Record<string, unknown> = {};
  runInNewContext(readFileSync("public/claude-preview/grafika.js", "utf8"), context);
  const renderer = context.Grafika as {
    scene: (c: unknown) => { v: number; cloud: number; ceil: number | null; storm: number; rain: number; snow: number; funnel: number };
    km: (v: number) => string;
    kmEn: (v: number) => string;
  };
  const base = { visibility: 9999, ceiling: 5000, weather: [], wind: null };
  assert.equal(renderer.scene({ ...base, visibility: 100 }).v, 100);
  assert.equal(renderer.scene({ ...base, visibility: 0 }).v, 50);
  assert.equal(renderer.km(0), "<50\u00a0m");
  assert.equal(renderer.kmEn(0), "<50\u00a0m");
  assert.equal(renderer.scene({ ...base, ceiling: 200 }).ceil, 200);
  assert.ok(renderer.scene({ ...base, ceiling: 200 }).cloud > renderer.scene(base).cloud);
  assert.equal(renderer.scene({ ...base, ceiling: null }).ceil, null);
  assert.ok(renderer.scene({ ...base, weather: ["TSRA"] }).storm > 0);
  assert.ok(renderer.scene({ ...base, weather: ["TSRA"] }).rain > 0);
  assert.equal(renderer.scene({ ...base, weather: ["VCRA"] }).rain, 0);
  assert.equal(renderer.scene({ ...base, weather: ["RETS"] }).storm, 0);
  assert.equal(renderer.scene({ ...base, weather: ["VCFC"] }).funnel, 0);
  assert.ok(renderer.scene({ ...base, weather: ["SN"] }).snow > 0);
});
