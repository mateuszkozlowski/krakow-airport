import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { resolve } from "node:path";

test("model copy renders correct counts and evidence notes", () => {
  // The guide imports Next's client Link. Render its element tree with regular
  // React rather than the react-server condition used by the service tests.
  const result = spawnSync(
    process.execPath,
    ["--import", "tsx", "--test", resolve("tests/model-copy-render.ts")],
    { encoding: "utf8" },
  );
  assert.equal(result.status, 0, result.stdout + result.stderr);
});
