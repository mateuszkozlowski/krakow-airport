import { test } from "node:test";
import assert from "node:assert/strict";
import { withTrip } from "../src/lib/trip-links";
import { airHelpUrls } from "../src/lib/partners";

test("a guide round trip keeps the selected UTC instant and operation", () => {
  const trip = new URLSearchParams({
    at: "2026-12-26T07:15:00.000Z",
    operation: "arrival",
    utm_source: "private-campaign",
  });
  const guide = new URL(
    withTrip("/en/fog-at-krakow-airport", trip),
    "https://www.krk.flights",
  );
  assert.equal(guide.searchParams.get("at"), trip.get("at"));
  assert.equal(guide.searchParams.get("operation"), "arrival");
  assert.equal(guide.searchParams.get("utm_source"), null);
  const back = new URL(withTrip("/en", guide.searchParams), guide.origin);
  assert.equal(back.search, guide.search);
});

test("a link's explicit selection wins and fragments remain after its query", () => {
  const current = new URLSearchParams({
    at: "2026-12-26T07:15Z",
    operation: "arrival",
  });
  const target = new URL(
    withTrip("/pl?operation=departure#trip-result", current),
    "https://www.krk.flights",
  );
  assert.equal(target.searchParams.get("operation"), "departure");
  assert.equal(target.searchParams.get("at"), "2026-12-26T07:15:00.000Z");
  assert.equal(target.hash, "#trip-result");
});

test("trip details never follow external, protocol-relative or same-page anchor links", () => {
  const current = new URLSearchParams({
    at: "2026-12-26T07:15Z",
    operation: "arrival",
  });
  for (const href of [
    airHelpUrls.pl,
    airHelpUrls.en,
    "//example.org/path",
    "/\\example.org/path",
    "#expenses",
    "mailto:contact@example.org",
  ])
    assert.equal(withTrip(href, current), href);
});

test("invalid values are ignored and choosing only a direction is retained", () => {
  assert.equal(
    withTrip(
      "/pl/mgla-balice",
      new URLSearchParams({ at: "not-a-time", operation: "other" }),
    ),
    "/pl/mgla-balice",
  );
  assert.equal(
    withTrip("/pl", new URLSearchParams({ operation: "arrival" })),
    "/pl?operation=arrival",
  );
  assert.equal(withTrip("/pl", new URLSearchParams()), "/pl");
});

test("native Warsaw form times become UTC while DST gaps and folds remain unselected", () => {
  const winter = new URL(
    withTrip(
      "/pl/mgla-balice",
      new URLSearchParams({ at: "2026-12-26T08:15" }),
    ),
    "https://www.krk.flights",
  );
  assert.equal(winter.searchParams.get("at"), "2026-12-26T07:15:00.000Z");
  for (const at of ["2027-03-28T02:30", "2027-10-31T02:30"])
    assert.equal(withTrip("/pl", new URLSearchParams({ at })), "/pl");
});
