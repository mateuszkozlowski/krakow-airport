import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";

// Exercise the actual browser scene calculation without requiring WebGL.
function scene(weather = { v: 10000, ceil: null as number | null, rain: 0, snow: 0, storm: 0 }) {
  const context = { window: {} as { Scena?: { prototype: { params: (c: unknown, date: number) => { sunset: number; sunx: number } } } }, Grafika: { scene: () => weather }, Math, Date };
  runInNewContext(readFileSync("public/claude-preview/scena.js", "utf8"), context);
  return (time: string, cloudKnown = true, ceiling: number | null = null) => context.window.Scena!.prototype.params({ cloudsKnown: cloudKnown, ceiling }, Date.parse(time));
}

test("sunset follows local solar time and changes position with the season", () => {
  const p = scene();
  const spring = p("2026-03-20T16:30:00Z");
  const summer = p("2026-06-21T18:35:00Z");
  const winter = p("2026-12-21T14:30:00Z");
  assert.ok(spring.sunset > 0 && summer.sunset > 0 && winter.sunset > 0);
  assert.ok(winter.sunx < spring.sunx && spring.sunx < summer.sunx);
  assert.equal(p("2026-12-21T07:00:00Z").sunset, 0); // sunrise, opposite direction
  assert.equal(p("2026-12-21T12:00:00Z").sunset, 0);
  assert.equal(p("2026-12-21T15:00:00Z").sunset, 0);
  assert.equal(p("2026-06-21T14:30:00Z").sunset, 0);
});

test("unknown clouds, low visibility, precipitation and storms do not show a clear sun", () => {
  const at = "2026-03-20T16:30:00Z";
  assert.equal(scene()(at, false).sunset, 0);
  assert.equal(scene()(at, true, 500).sunset, 0);
  for (const change of [{ v: 500 }, { rain: 1 }, { snow: 1 }, { storm: 1 }]) {
    assert.equal(scene({ v: 10000, ceil: null, rain: 0, snow: 0, storm: 0, ...change })(at).sunset, 0);
  }
});
