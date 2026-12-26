import { test } from "node:test";
import assert from "node:assert/strict";
import {
  weatherShareMetadata,
  weatherSharePreview,
  weatherShareSelection,
  weatherWebsiteSchema,
  shareForecastPeriod,
} from "../src/lib/weather/share";
import type {
  Assessment,
  Conditions,
  Level,
  Period,
  Snapshot,
} from "../src/lib/weather/model";
import { GET } from "../src/app/api/og/route";
import { readFileSync } from "node:fs";
import config from "../next.config";

const now = Date.parse("2026-12-25T12:00:00Z");
const minute = 60000;
const hour = 60 * minute;
const at = (offset = 0) => new Date(now + offset).toISOString();
const assessment = (level: Level | null): Assessment => ({
  level,
  reasons: [],
  crosswind: null,
  basis: level === null ? "missing" : "visibility",
});
const conditions: Conditions = {
  visibility: 9999,
  ceiling: null,
  wind: null,
  weather: [],
  temperature: 5,
  dewpoint: 2,
  rvr: [],
  cavok: true,
};
function period(level: Level | null = 1): Period {
  return {
    start: at(hour),
    end: at(2 * hour),
    conditions,
    arrival: assessment(level),
    departure: assessment(level),
    scenarios: [],
    source: "TAF",
  };
}
function snapshot(p = period()): Snapshot {
  const fresh = () => ({
    state: "fresh" as const,
    fetchedAt: at(),
    detail: "fixture",
  });
  return {
    version: 2,
    generatedAt: at(),
    observed: { at: at(), raw: "fixture", conditions },
    history: [],
    forecast: [p],
    current: { arrival: assessment(1), departure: assessment(1) },
    sources: {
      metar: fresh(),
      taf: fresh(),
      model: fresh(),
      ensemble: fresh(),
    },
    ensemble: [],
    taf: { issued: at(-hour), end: at(12 * hour), raw: "fixture" },
    fogSignal: null,
  };
}
function preview(data: Snapshot, selected = at(1.5 * hour)) {
  return weatherSharePreview(
    data,
    weatherShareSelection({ at: selected, operation: "departure" }),
    "pl",
    now,
  );
}

test("share selection normalizes UTC and Warsaw times without guessing DST gaps or folds", () => {
  assert.equal(
    weatherShareSelection({ at: "2026-12-26T19:00" }).at,
    "2026-12-26T18:00:00.000Z",
  );
  assert.equal(
    weatherShareSelection({ at: "2026-12-26T18:00Z" }).at,
    "2026-12-26T18:00:00.000Z",
  );
  for (const value of [
    "2026-10-25T02:30",
    "2026-03-29T02:30",
    "invalid",
    "",
    [at(hour), at(2 * hour)],
  ]) {
    const selection = weatherShareSelection({ at: value });
    assert.equal(selection.requested, true);
    assert.equal(selection.at, null);
  }
  assert.equal(weatherShareSelection({}).requested, false);
  assert.equal(weatherShareSelection({}).operation, "arrival");
  assert.equal(weatherShareSelection({ operation: "departure" }).operation, "departure");
  assert.equal(weatherShareSelection({ operation: "arrival" }).operation, "arrival");
});

test("trip metadata carries normalized time and direction into both image URLs while SEO alternates stay clean", () => {
  for (const locale of ["pl", "en"] as const) {
    const metadata = weatherShareMetadata(locale, {
      at: "2026-12-26T19:00",
      operation: "arrival",
    });
    const graph = metadata.openGraph as {
      url: string;
      images: { url: string }[];
    };
    const twitter = metadata.twitter as { images: { url: string }[] };
    const image = new URL(graph.images[0].url);
    assert.equal(image.pathname, "/api/og");
    assert.equal(image.searchParams.get("at"), "2026-12-26T18:00:00.000Z");
    assert.equal(image.searchParams.get("operation"), "arrival");
    assert.equal(image.searchParams.get("lang"), locale);
    assert.equal(twitter.images[0].url, image.toString());
    assert.equal(
      new URL(graph.url).searchParams.get("at"),
      image.searchParams.get("at"),
    );
    assert.match(
      String(metadata.title),
      locale === "pl" ? /Przylot/ : /Arrival/,
    );
    assert.match(String(metadata.title), /19:00/);
    assert.equal(
      metadata.alternates?.canonical,
      `https://www.krk.flights/${locale}`,
    );
    assert.deepEqual(metadata.alternates?.languages, {
      "pl-PL": "https://www.krk.flights/pl",
      "en-GB": "https://www.krk.flights/en",
      "x-default": "https://www.krk.flights/pl",
    });
  }
});

test("invalid selection remains explicit in metadata and cannot turn into a generic low-risk preview", () => {
  const metadata = weatherShareMetadata("pl", { at: [at(), at(hour)] });
  const images = (metadata.openGraph as { images: { url: string }[] }).images;
  assert.equal(new URL(images[0].url).searchParams.get("at"), "invalid");
  assert.equal(
    weatherSharePreview(
      snapshot(),
      weatherShareSelection({ at: "invalid" }),
      "pl",
      now,
    ).kind,
    "unknown",
  );
});

test("generic preview offers app value and does not label current observations as a future risk", () => {
  const data = snapshot(period(4));
  data.current.arrival = assessment(4);
  data.current.departure = assessment(4);
  const generic = weatherSharePreview(
    data,
    weatherShareSelection({}),
    "en",
    now,
  );
  assert.equal(generic.kind, "generic");
  assert.equal(generic.level, null);
  assert.match(generic.message, /Visibility/);
  assert.doesNotMatch(generic.message, /risk|disruption|good/i);
});

test("selected forecast names the chance of worse weather for the same operation", () => {
  const data = snapshot();
  data.forecast[0].scenarios = [
    {
      kind: "PROB30 TEMPO",
      probability: 30,
      conditions: {
        ...conditions,
        weather: ["FG"],
        visibility: 200,
        cavok: false,
      },
      arrival: assessment(4),
      departure: assessment(3),
    },
  ];
  assert.equal(preview(data).level, null);
  assert.match(preview(data).message, /30%/);
  const arrival = weatherSharePreview(
    data,
    weatherShareSelection({ at: at(1.5 * hour), operation: "arrival" }),
    "en",
    now,
  );
  assert.equal(arrival.kind, "forecast");
  assert.equal(arrival.level, null);
  assert.equal(arrival.message, "Weather is unlikely to disrupt landings. 30% chance of worse conditions.");
  assert.match(arrival.heading, /Arrival/);
  assert.equal(data.forecast[0].arrival.level, 1);
  assert.equal(data.current.arrival.level, 1);
});

test("missing or unknown selected data stays unknown instead of falling back to current low risk", () => {
  const data = snapshot(period(null));
  data.forecast[0].scenarios = [
    {
      kind: "TEMPO",
      probability: null,
      conditions,
      arrival: assessment(4),
      departure: assessment(4),
    },
  ];
  assert.equal(preview(data).kind, "unknown");
  data.forecast = [];
  assert.equal(preview(data).level, null);
  assert.equal(preview(data).message, "Prognoza niedostępna");
});

test("sharing good visibility also states that the cloud height is missing", () => {
  const p = period();
  p.source = "model";
  p.conditions = { ...conditions, visibility: 7200, ceiling: null, cavok: false };
  const data = snapshot(p);
  const result = weatherSharePreview(data, weatherShareSelection({ at: at(1.5 * hour), operation: "arrival" }), "pl", now);
  assert.equal(result.kind, "unknown");
  assert.equal(result.level, null);
  assert.equal(result.message, "Na razie nie widać utrudnień. Brak danych o wysokości chmur.");
});

test("TAF sharing requires current source state and nonfuture fetch/issue timestamps", () => {
  const boundary = snapshot(period(3));
  boundary.sources.taf.fetchedAt = at(-30 * minute);
  boundary.taf!.issued = at(-12 * hour);
  assert.equal(preview(boundary).level, 3);
  for (const change of [
    (data: Snapshot) => {
      data.sources.taf.state = "stale";
    },
    (data: Snapshot) => {
      data.sources.taf.state = "missing";
    },
    (data: Snapshot) => {
      data.sources.taf.fetchedAt = at(-30 * minute - 1);
    },
    (data: Snapshot) => {
      data.sources.taf.fetchedAt = at(1);
    },
    (data: Snapshot) => {
      data.sources.taf.fetchedAt = null;
    },
    (data: Snapshot) => {
      data.taf!.issued = at(-12 * hour - 1);
    },
    (data: Snapshot) => {
      data.taf!.issued = at(1);
    },
    (data: Snapshot) => {
      data.taf!.end = at();
    },
    (data: Snapshot) => {
      data.taf!.end = at(hour);
    },
    (data: Snapshot) => {
      data.taf = null;
    },
  ]) {
    const data = structuredClone(boundary);
    change(data);
    assert.equal(preview(data).kind, "unknown");
    assert.equal(preview(data).level, null);
  }
});

test("model sharing observes its own freshness boundary without requiring a TAF", () => {
  const data = snapshot({ ...period(2), source: "model" });
  data.taf = null;
  data.sources.taf.state = "missing";
  data.sources.model.fetchedAt = at(-hour + 1);
  assert.equal(preview(data).level, 2);
  for (const value of [at(-hour), at(1), null, "invalid"]) {
    data.sources.model.fetchedAt = value;
    assert.equal(preview(data).kind, "unknown");
  }
});

test("forecast coverage is half-open and excludes past or out-of-horizon selections", () => {
  const data = snapshot(period(3));
  assert.equal(preview(data, at(hour)).level, 3);
  assert.equal(preview(data, at(2 * hour)).level, null);
  assert.equal(preview(data, at(-1)).level, null);
  assert.equal(preview(data, "invalid").level, null);
  data.forecast[0].source = "model";
  data.forecast[0].start = at(48 * hour);
  data.forecast[0].end = at(49 * hour);
  assert.equal(preview(data, at(48 * hour)).level, 3);
  assert.equal(preview(data, at(48 * hour + 1)).level, null);
  assert.equal(
    weatherSharePreview(
      data,
      weatherShareSelection({ at: at(48 * hour) }),
      "pl",
      NaN,
    ).level,
    null,
  );
});

test("the shared freshness gate returns the covered source period without modifying it", () => {
  const data = snapshot(period(3));
  const before = structuredClone(data);
  assert.equal(
    shareForecastPeriod(data, at(1.5 * hour), now),
    data.forecast[0],
  );
  assert.deepEqual(data, before);
  for (const invalid of [
    { ...data.forecast[0], start: "invalid" },
    { ...data.forecast[0], end: "invalid" },
    { ...data.forecast[0], end: data.forecast[0].start },
  ]) {
    data.forecast = [invalid];
    assert.equal(shareForecastPeriod(data, at(1.5 * hour), now), null);
  }
});

test("home WebSite structured data has a stable clean URL and both languages", () => {
  const schema = weatherWebsiteSchema();
  assert.equal(schema["@type"], "WebSite");
  assert.equal(schema.url, "https://www.krk.flights");
  assert.equal(new URL(schema.url).search, "");
  assert.deepEqual(schema.inLanguage, ["pl-PL", "en-GB"]);
});

test("generic and unknown OG routes render valid PNGs without needing a live forecast", async () => {
  for (const query of [
    "lang=pl",
    "lang=en&at=invalid",
    "lang=pl&at=2000-01-01T12%3A00Z&operation=arrival",
  ]) {
    const response = await GET(
      new Request(`https://www.krk.flights/api/og?${query}`),
    );
    assert.equal(response.status, 200);
    assert.match(response.headers.get("content-type") ?? "", /^image\/png/);
    const bytes = Buffer.from(await response.arrayBuffer());
    assert.deepEqual(
      [...bytes.subarray(0, 8)],
      [137, 80, 78, 71, 13, 10, 26, 10],
    );
    assert.equal(bytes.readUInt32BE(16), 1200);
    assert.equal(bytes.readUInt32BE(20), 630);
    assert(bytes.length > 10000);
    assert.match(
      response.headers.get("cache-control") ?? "",
      query === "lang=pl" ? /max-age=86400/ : /max-age=60/,
    );
  }
});

test("fallback favicon embeds the existing PNG bytes unchanged in a valid ICO container", () => {
  const png = readFileSync("public/app-icon-192.png");
  const ico = readFileSync("public/favicon.ico");
  assert.equal(ico.readUInt16LE(0), 0);
  assert.equal(ico.readUInt16LE(2), 1);
  assert.equal(ico.readUInt16LE(4), 1);
  assert.equal(ico[6], 192);
  assert.equal(ico[7], 192);
  assert.equal(ico.readUInt32LE(14), png.length);
  assert.equal(ico.readUInt32LE(18), 22);
  assert.deepEqual(ico.subarray(22), png);
});

test("CSP rollout only reports and includes the configured script providers without a fake collector", async () => {
  assert(config.headers);
  const headers = (await config.headers()).flatMap((route) => route.headers);
  const policy = headers.find(
    (header) => header.key === "Content-Security-Policy-Report-Only",
  );
  assert(policy);
  assert.match(policy.value, /script-src 'self' 'unsafe-inline'/);
  for (const host of ["www.googletagmanager.com", "va.vercel-scripts.com"])
    assert(policy.value.includes(`https://${host}`));
  assert.doesNotMatch(policy.value, /cdn-cookieyes\.com/);
  assert.doesNotMatch(policy.value, /report-uri|report-to/);
  assert(!headers.some((header) => header.key === "Content-Security-Policy"));
});
