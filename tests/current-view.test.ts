import { test } from "node:test";
import assert from "node:assert/strict";
import { currentView } from "../src/lib/weather/current-view";
import { assess } from "../src/lib/weather/engine";
import { observation } from "../src/lib/weather/parse";
import { assessmentOutlook } from "../src/lib/weather/presentation";
import type { Snapshot } from "../src/lib/weather/model";

const now = Date.parse("2026-12-25T12:00:00Z");
const minute = 60000;
const at = (offset = 0) => new Date(now + offset).toISOString();

function snapshot(groups = "07804KT 8000 NSC 12/08"): Snapshot {
  const observed = observation(`EPKK 251200Z ${groups} Q1013`, at());
  const fresh = () => ({
    state: "fresh" as const,
    fetchedAt: at(),
    detail: "fixture",
  });
  return {
    version: 2,
    generatedAt: at(),
    observed,
    history: [observed],
    forecast: [],
    current: {
      arrival: assess(observed.conditions, "arrival"),
      departure: assess(observed.conditions, "departure"),
    },
    sources: {
      metar: fresh(),
      taf: fresh(),
      model: fresh(),
      ensemble: fresh(),
    },
    ensemble: [],
    taf: null,
    fogSignal: null,
  };
}

test("fresh current weather preserves all advisory bands and the original measured values", () => {
  for (const [groups, level] of [
    ["07804KT 8000 NSC 12/08", 1],
    ["07804KT 8000 -SN NSC 02/01", 2],
    ["07804KT 8000 TSRA NSC 12/08", 3],
    ["07804KT 0200 FG NSC 04/03", 4],
  ] as const) {
    const data = snapshot(groups);
    const before = structuredClone(data);
    for (const locale of ["pl", "en"] as const) {
      const view = currentView(data, "arrival", locale, now);
      assert.equal(view.level, level);
      assert.equal(view.fresh, true);
      assert.equal(view.state, "fresh");
      assert.equal(view.observedAt, at());
      assert.strictEqual(view.assessment, data.current.arrival);
      assert.strictEqual(view.conditions, data.observed!.conditions);
      assert.equal(
        view.message,
        assessmentOutlook(data.current.arrival, locale, "arrival").message,
      );
    }
    assert.deepEqual(data, before);
  }
});

test("current arrival and departure use their own assessed METAR result", () => {
  const data = snapshot("07804KT 0500 FG NSC 04/03");
  assert.equal(currentView(data, "arrival", "pl", now).level, 4);
  assert.equal(currentView(data, "departure", "pl", now).level, 3);
  assert.strictEqual(
    currentView(data, "departure", "en", now).assessment,
    data.current.departure,
  );
});

test("missing or contradictory forecasts never invalidate a fresh current METAR", () => {
  const data = snapshot();
  const expected = currentView(data, "arrival", "pl", now);
  data.sources.taf = { state: "missing", fetchedAt: null, detail: "missing" };
  data.sources.model = { state: "disabled", fetchedAt: null, detail: "off" };
  data.sources.ensemble = {
    state: "stale",
    fetchedAt: at(-1e8),
    detail: "old",
  };
  assert.deepEqual(currentView(data, "arrival", "pl", now), expected);
  data.forecast = [
    {
      start: at(),
      end: at(60 * minute),
      source: "model",
      conditions: { ...data.observed!.conditions, visibility: 100 },
      arrival: { ...data.current.arrival, level: 4 },
      departure: { ...data.current.departure, level: 4 },
      scenarios: [],
    },
  ];
  assert.equal(currentView(data, "arrival", "pl", now).level, 1);
  assert.equal(data.observed!.conditions.ceiling, null);
});

test("current freshness includes exactly 90-minute observations and 10-minute fetches", () => {
  const data = snapshot();
  data.observed!.at = at(-90 * minute);
  data.sources.metar.fetchedAt = at(-10 * minute);
  assert.equal(currentView(data, "arrival", "pl", now).fresh, true);
  data.observed!.at = at(-90 * minute - 1);
  assert.equal(currentView(data, "arrival", "pl", now).fresh, false);
  data.observed!.at = at();
  data.sources.metar.fetchedAt = at(-10 * minute - 1);
  assert.equal(currentView(data, "arrival", "pl", now).fresh, false);
});

test("stale current reports lose their assessment and readings without losing timestamp context", () => {
  const data = snapshot("07804KT 0200 FG NSC 04/03");
  data.observed!.at = at(-91 * minute);
  const before = structuredClone(data);
  for (const [locale, message] of [
    ["pl", "Pomiar nieaktualny"],
    ["en", "Outdated weather report"],
  ] as const) {
    const view = currentView(data, "arrival", locale, now);
    assert.equal(view.fresh, false);
    assert.equal(view.state, "stale");
    assert.equal(view.level, null);
    assert.equal(view.message, message);
    assert.equal(view.conditions, null);
    assert.equal(view.observedAt, data.observed!.at);
    assert.deepEqual(view.assessment, {
      level: null,
      reasons: ["missing"],
      crosswind: null,
      basis: "missing",
    });
  }
  assert.deepEqual(data, before);
});

test("a missing current report never falls back to a known stored or forecast level", () => {
  const data = snapshot();
  data.observed = null;
  for (const [locale, message] of [
    ["pl", "Brak bieżącego pomiaru"],
    ["en", "No current weather report"],
  ] as const) {
    const view = currentView(data, "departure", locale, now);
    assert.equal(view.state, "missing");
    assert.equal(view.fresh, false);
    assert.equal(view.message, message);
    assert.equal(view.level, null);
    assert.equal(view.conditions, null);
    assert.equal(view.observedAt, null);
  }
});

test("future or invalid observations, fetches and clocks cannot look current", () => {
  for (const observedAt of [at(1), "invalid"]) {
    const data = snapshot();
    data.observed!.at = observedAt;
    const view = currentView(data, "arrival", "en", now);
    assert.equal(view.fresh, false);
    assert.equal(view.level, null);
    assert.equal(view.conditions, null);
  }
  for (const fetchedAt of [at(1), "invalid", null]) {
    const data = snapshot();
    data.sources.metar.fetchedAt = fetchedAt;
    assert.equal(currentView(data, "arrival", "pl", now).fresh, false);
  }
  for (const invalidNow of [NaN, Infinity, -Infinity, 1e100])
    assert.equal(
      currentView(snapshot(), "arrival", "pl", invalidNow).level,
      null,
    );
  for (const state of ["stale", "missing", "disabled"] as const) {
    const data = snapshot();
    data.sources.metar.state = state;
    assert.equal(currentView(data, "arrival", "en", now).level, null);
  }
});

test("a fresh but unassessable measurement does not become a good forecast", () => {
  const data = snapshot();
  data.current.arrival = {
    level: null,
    reasons: ["missing"],
    crosswind: null,
    basis: "missing",
  };
  const view = currentView(data, "arrival", "en", now);
  assert.equal(view.fresh, true);
  assert.equal(view.state, "fresh");
  assert.equal(view.level, null);
  assert.match(view.message, /^Visibility:/);
  assert.strictEqual(view.conditions, data.observed!.conditions);
});

test("an ambiguous upper RVR bound is shown as a bound, not an assurance from general visibility", () => {
  const data = snapshot("07804KT 9999 R25/M2000 NSC 12/08");
  const view = currentView(data, "arrival", "pl", now);
  assert.equal(view.level, null);
  assert.equal(view.message, "Możliwe utrudnienia przy lądowaniu.");
  assert.equal(view.assessment.basis, "rvr");
  const near = snapshot("07804KT 9999 R25/M0600 NSC 12/08");
  assert.equal(currentView(near, "arrival", "pl", now).level, null);
  assert.equal(currentView(near, "arrival", "pl", now).message, "Możliwe utrudnienia przy lądowaniu.");
  const hazard = snapshot("07804KT 9999 R25/M0600 BKN001 12/08");
  assert.equal(currentView(hazard, "arrival", "pl", now).level, 4);
});

test("unrelated or malformed RVR cannot override the airport's reported reading", () => {
  const data = snapshot("07804KT 9999 R25/M2000 NSC 12/08");
  data.observed!.conditions.rvr.unshift({ runway: "20", min: 50, max: null, minQualifier: null, maxQualifier: null, trend: null });
  data.current.arrival = assess(data.observed!.conditions, "arrival");
  const view = currentView(data, "arrival", "pl", now);
  assert.equal(view.message, "Możliwe utrudnienia przy lądowaniu.");
  assert.equal(view.level, null);
});
