import { test } from "node:test";
import assert from "node:assert/strict";
import {
  analyticsChoice,
  analyticsCookie,
  consentLifetime,
  consentStorageKey,
  cookieDomains,
  storedAnalyticsChoice,
  vendorAnalyticsChoice,
} from "../src/lib/consent";
import {
  chooseAnalytics,
  consentSnapshot,
  startConsent,
} from "../src/components/site/consent-store";

const now = Date.parse("2026-12-26T00:00:00Z");
const stored = (analytics: boolean, updatedAt = now) =>
  JSON.stringify({ version: 1, analytics, updatedAt });
const vendor = (analytics: boolean, isUserActionCompleted = true) => ({
  categories: { necessary: true, analytics },
  isUserActionCompleted,
});

test("analytics requires an explicit boolean choice, never vendor defaults", () => {
  for (const data of [
    undefined,
    {},
    vendor(true, false),
    { categories: { analytics: true } },
  ])
    assert.equal(vendorAnalyticsChoice(data), null);
  assert.equal(vendorAnalyticsChoice(vendor(true)), true);
  assert.equal(vendorAnalyticsChoice(vendor(false)), false);
  assert.equal(
    vendorAnalyticsChoice({
      ...vendor(true),
      categories: { analytics: "yes" },
    }),
    null,
  );
});

test("a saved refusal wins over an older CookieYes acceptance", () => {
  assert.equal(analyticsChoice(stored(false), vendor(true), now), false);
  assert.equal(analyticsChoice(stored(true), vendor(false), now), true);
  assert.equal(analyticsChoice(null, vendor(true), now), true);
  assert.equal(analyticsChoice(null, vendor(false), now), false);
  assert.equal(analyticsChoice(null, undefined, now), null);
});

test("expired, future, malformed and unknown-version records fail closed", () => {
  for (const record of [
    "",
    "{broken",
    "null",
    stored(true, now + 1),
    stored(true, now - consentLifetime),
    JSON.stringify({ version: 2, analytics: true, updatedAt: now }),
    JSON.stringify({ version: 1, analytics: "true", updatedAt: now }),
  ]) {
    assert.equal(storedAnalyticsChoice(record, now), null);
    assert.equal(analyticsChoice(record, vendor(true), now), null);
  }
  assert.equal(
    storedAnalyticsChoice(stored(true, now - consentLifetime + 1), now),
    true,
  );
  assert.equal(storedAnalyticsChoice(stored(false, now), now), false);
});

test("withdrawal cleanup targets analytics cookies and parent domains only", () => {
  for (const name of ["_ga", "_ga_QCPMT7059K", "_gid", "_gat", "_gat_gtag_X"])
    assert.equal(analyticsCookie(name), true);
  for (const name of [
    "cookieyes-consent",
    "krk-analytics-consent-v1",
    "language",
    "_garden",
    "booking",
  ])
    assert.equal(analyticsCookie(name), false);
  assert.deepEqual(cookieDomains("www.krk.flights"), [
    "",
    "www.krk.flights",
    ".www.krk.flights",
    "krk.flights",
    ".krk.flights",
  ]);
  assert.equal(cookieDomains("www.krk.flights").includes("flights"), false);
});

test("consent transitions disable collection before CMP actions and reload after withdrawal", () => {
  const globals = [
    "window",
    "document",
    "localStorage",
    "location",
    "HTMLInputElement",
    "HTMLElement",
  ] as const;
  const previous = globals.map((name) =>
    Object.getOwnPropertyDescriptor(globalThis, name),
  );
  const storage = new Map<string, string>();
  const cookies = new Map([
    ["_ga", "old-id"],
    ["cookieyes-consent", "vendor-id"],
    ["language", "pl"],
  ]);
  class Input {
    checked = false;
  }
  const analytics = new Input();
  const doc = Object.assign(new EventTarget(), {
    getElementById: () => analytics,
    activeElement: null,
  });
  Object.defineProperty(doc, "cookie", {
    get: () =>
      [...cookies].map(([name, value]) => `${name}=${value}`).join("; "),
    set: (value: string) => {
      if (value.includes("Max-Age=0")) cookies.delete(value.split("=")[0]);
    },
  });
  let reloads = 0;
  let vendorChoice = true;
  const commands: { storage: unknown; disabled: unknown }[] = [];
  const win = Object.assign(new EventTarget(), {
    getCkyConsent: () => vendor(vendorChoice),
    performBannerAction: (action: string) => {
      if (action === "reject") {
        assert.equal(Reflect.get(win, "ga-disable-G-TEST"), true);
        vendorChoice = false;
      } else vendorChoice = analytics.checked;
      doc.dispatchEvent(new Event("cookieyes_consent_update"));
    },
    gtag: (
      _command: string,
      _mode: string,
      values: { analytics_storage: string },
    ) => {
      commands.push({
        storage: values.analytics_storage,
        disabled: Reflect.get(win, "ga-disable-G-TEST"),
      });
    },
  });
  const values = [
    win,
    doc,
    {
      getItem: (key: string) => storage.get(key) ?? null,
      setItem: (key: string, value: string) => storage.set(key, value),
    },
    { hostname: "www.krk.flights", reload: () => reloads++ },
    Input,
    class {},
  ];
  globals.forEach((name, index) =>
    Object.defineProperty(globalThis, name, {
      configurable: true,
      value: values[index],
    }),
  );
  let stop = () => {};
  try {
    storage.set(consentStorageKey, stored(false, Date.now()));
    stop = startConsent("G-TEST");
    assert.equal(consentSnapshot().choice, false);
    assert.equal(vendorChoice, false);
    assert.deepEqual(commands.at(-1), { storage: "denied", disabled: true });
    assert.equal(cookies.has("_ga"), false);
    chooseAnalytics(true);
    assert.equal(consentSnapshot().choice, true);
    assert.equal(vendorChoice, true);
    assert.deepEqual(commands.at(-1), { storage: "granted", disabled: false });
    cookies.set("_ga_TEST", "accepted-id");
    chooseAnalytics(false);
    assert.equal(consentSnapshot().choice, false);
    assert.equal(vendorChoice, false);
    assert.equal(reloads, 1);
    assert.deepEqual(commands.at(-1), { storage: "denied", disabled: true });
    assert.deepEqual(
      [...cookies],
      [
        ["cookieyes-consent", "vendor-id"],
        ["language", "pl"],
      ],
    );
    storage.clear();
    const event = new Event("storage");
    Object.defineProperty(event, "key", { value: consentStorageKey });
    win.dispatchEvent(event);
    assert.equal(consentSnapshot().choice, null);
    assert.equal(Reflect.get(win, "ga-disable-G-TEST"), true);
  } finally {
    stop();
    globals.forEach((name, index) => {
      const descriptor = previous[index];
      if (descriptor) Object.defineProperty(globalThis, name, descriptor);
      else Reflect.deleteProperty(globalThis, name);
    });
  }
});
