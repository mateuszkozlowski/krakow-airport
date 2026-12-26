import { test } from "node:test";
import assert from "node:assert/strict";
import {
  analyticsCookie,
  consentLifetime,
  consentStorageKey,
  cookieDomains,
  storedAnalyticsChoice,
} from "../src/lib/consent";
import {
  chooseAnalytics,
  consentSnapshot,
  startConsent,
} from "../src/components/site/consent-store";
const now = Date.parse("2026-12-26T00:00:00Z");
const stored = (analytics: boolean, updatedAt = now) =>
  JSON.stringify({ version: 1, analytics, updatedAt });
test("only a valid explicit local choice grants analytics", () => {
  for (const value of [
    null,
    "",
    "{bad",
    "null",
    stored(true, now + 1),
    stored(true, now - consentLifetime),
    JSON.stringify({ version: 2, analytics: true, updatedAt: now }),
  ])
    assert.equal(storedAnalyticsChoice(value, now), null);
  assert.equal(
    storedAnalyticsChoice(stored(true, now - consentLifetime + 1), now),
    true,
  );
  assert.equal(storedAnalyticsChoice(stored(false), now), false);
});
test("withdrawal only removes analytics cookies across parent domains", () => {
  for (const name of ["_ga", "_ga_TEST", "_gid", "_gat_X"])
    assert.equal(analyticsCookie(name), true);
  for (const name of ["booking", "cookieyes-consent", "_garden"])
    assert.equal(analyticsCookie(name), false);
  assert.deepEqual(cookieDomains("www.krk.flights"), [
    "",
    "www.krk.flights",
    ".www.krk.flights",
    "krk.flights",
    ".krk.flights",
  ]);
});
test("consent starts denied, requires storage and withdrawal clears cookies and reloads", () => {
  const keys = [
    "window",
    "document",
    "localStorage",
    "location",
    "HTMLElement",
  ] as const;
  const previous = keys.map((key) =>
    Object.getOwnPropertyDescriptor(globalThis, key),
  );
  const storage = new Map<string, string>();
  const cookies = new Map([
    ["_ga", "old"],
    ["booking", "keep"],
  ]);
  const doc = Object.assign(new EventTarget(), { activeElement: null });
  Object.defineProperty(doc, "cookie", {
    get: () => [...cookies].map(([k, v]) => `${k}=${v}`).join("; "),
    set: (value: string) => {
      if (value.includes("Max-Age=0")) cookies.delete(value.split("=")[0]);
    },
  });
  let reloads = 0,
    broken = false;
  const win = Object.assign(new EventTarget(), { gtag: () => {} });
  const globals = [
    win,
    doc,
    {
      getItem: (key: string) => storage.get(key) ?? null,
      setItem: (key: string, value: string) => {
        if (broken) throw Error("blocked");
        storage.set(key, value);
      },
    },
    { hostname: "www.krk.flights", reload: () => reloads++ },
    class {},
  ];
  keys.forEach((key, i) =>
    Object.defineProperty(globalThis, key, {
      configurable: true,
      value: globals[i],
    }),
  );
  let stop = () => {};
  try {
    stop = startConsent("G-TEST");
    assert.equal(consentSnapshot().choice, null);
    assert.equal(Reflect.get(win, "ga-disable-G-TEST"), true);
    broken = true;
    chooseAnalytics(true);
    assert.equal(consentSnapshot().choice, null);
    assert.equal(consentSnapshot().error, true);
    broken = false;
    chooseAnalytics(true);
    assert.equal(consentSnapshot().choice, true);
    assert.ok(storage.has(consentStorageKey));
    cookies.set("_ga_TEST", "new");
    chooseAnalytics(false);
    assert.equal(consentSnapshot().choice, false);
    assert.equal(Reflect.get(win, "ga-disable-G-TEST"), true);
    assert.equal(reloads, 1);
    assert.deepEqual([...cookies], [["booking", "keep"]]);
  } finally {
    stop();
    keys.forEach((key, i) => {
      const v = previous[i];
      if (v) Object.defineProperty(globalThis, key, v);
      else Reflect.deleteProperty(globalThis, key);
    });
  }
});
