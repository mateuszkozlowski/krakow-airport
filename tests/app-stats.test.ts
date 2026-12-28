import { test } from "node:test";
import assert from "node:assert/strict";
import { addDownload, addPing, mayCount, readPing, readStats } from "../src/lib/app/stats";
import { statsPage } from "../src/lib/app/stats-page";

const now = Date.parse("2026-12-30T10:00:00Z");
const full = {
  version: 3, android: 36, first: ["day", "week", "month", "alive"], fresh: true, cohort: "2026-W53",
  state: { flights: 1, allowed: true, widget: false, evening: true, changes: true }, did: { added: 2, calendar: 1 },
};

test("app statistics keep sums and refuse everything unknown", () => {
  const p = readPing(full)!;
  assert.equal(p.counts["did:added"], 2);
  assert.equal(p.counts["has:widget"], undefined);
  assert.deepEqual(p.returns, { "2026-W53:0": 1 });
  assert.deepEqual(readPing({ version: 3, android: 36, cohort: "2026-W53", back: "7" })?.returns, { "2026-W53:7": 1 });
  for (const bad of [null, [], {}, { ...full, version: "3" }, { ...full, first: ["day", "day"] }, { ...full, first: ["year"] }, { ...full, did: { name: 1 } },
    { ...full, did: { added: 51 } }, { ...full, did: { added: 1.5 } }, { ...full, cohort: "x" }, { ...full, state: { flights: 9 } }, { version: 3, android: 36 }])
    assert.equal(readPing(bad), null, JSON.stringify(bad));
});

test("stored statistics carry no address and are read back per day", async () => {
  process.env.CRON_SECRET ??= "test-secret";
  const calls: (string | number)[][] = [];
  const store = (async (...c: (string | number)[]) => { calls.push(c); return 1; }) as never;
  await addPing(readPing(full)!, now, store);
  await addDownload("<x>", now, store);
  assert.equal(await mayCount("203.0.113.7", now, store), true);
  assert.equal(calls[0][3], "krk:app:dzien:2026-12-30");
  assert.equal(calls[0][4], "krk:app:powroty:2026-W53");
  assert.match(String(calls[0][1]), /EXPIRE',KEYS\[2\],65664000/);
  assert.ok(calls[1].includes("file:strona"));
  assert.doesNotMatch(JSON.stringify(calls), /203\.0\.113/);
  const s = await readStats(91, now, (async (...args: (string | number)[]) => Array.from({ length: Number(args[2]) }, (_, i) => (i === 90 ? ["day", "4", "week", "2"] : i === 91 ? ["0", "3"] : []))) as never);
  assert.equal(s.days.at(-1)!.day, "2026-12-30");
  assert.equal(s.days.at(-1)!.counts.day, 4);
  const html = statsPage(s);
  assert.match(html, /<dt>Osoby dziś<\/dt><dd>4<\/dd>/);
  assert.match(html, /28 gru – 3 sty/);
  assert.match(html, /za wcześnie/);
  assert.doesNotMatch(html, /NaN|undefined/);
});
