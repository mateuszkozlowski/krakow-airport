import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { decorateClaudeDocument } from "../src/lib/weather/claude-preview";

const source = readFileSync("public/claude-preview/android-test-invite.js", "utf8");
const day = 86400000;
const epoch = Date.parse("2027-01-01T12:00:00Z");
const choice = (analytics: boolean, at = epoch) => JSON.stringify({ version: 1, analytics, updatedAt: at });

function simulation(ua = "Mozilla Android", saved: string | null = choice(false), lang = "pl", dismissedAt?: number) {
  let now = epoch, blocked = false;
  const storage = new Map<string, string>();
  if (saved !== null) storage.set("krk-analytics-consent-v2", saved);
  if (dismissedAt) storage.set("krk-android-test-invite-dismissed", String(dismissedAt));
  const scheduled: { at: number; fn: () => void }[] = [];
  const shown: { html: string; close: () => void; remove: () => void }[] = [];
  class Clock extends Date { static now() { return now; } }
  const document = {
    hidden: false,
    documentElement: { lang },
    querySelector() { return blocked ? {} : null; },
    createElement() {
      let close = () => {};
      const card = {
        className: "", innerHTML: "", setAttribute() {}, addEventListener() {},
        querySelector() { return { addEventListener(_type: string, fn: () => void) { close = fn; } }; },
        remove() { const n = shown.findIndex((x) => x.remove === card.remove); if (n >= 0) shown.splice(n, 1); },
      };
      Object.defineProperty(card, "close", { get: () => close });
      return card;
    },
    body: { append(card: { innerHTML: string; close: () => void; remove: () => void }) { shown.push({ html: card.innerHTML, close: card.close, remove: card.remove }); } },
  };
  runInNewContext(source, {
    document, navigator: { userAgent: ua, maxTouchPoints: 0 }, Date: Clock, Number, JSON,
    localStorage: { getItem: (key: string) => storage.get(key) ?? null, setItem: (key: string, value: string) => storage.set(key, value) },
    setTimeout: (fn: () => void, delay: number) => scheduled.push({ fn, at: now + delay }),
  });
  function advance(ms: number) {
    const end = now + ms;
    while (true) {
      scheduled.sort((a, b) => a.at - b.at);
      if (!scheduled.length || scheduled[0].at > end) break;
      const next = scheduled.shift()!; now = next.at; next.fn();
    }
    now = end;
  }
  return { shown, storage, advance, setBlocked: (value: boolean) => { blocked = value; } };
}

test("invitation waits for a cookie choice and avoids other popups", () => {
  const page = simulation("Android", null);
  page.advance(30000);
  assert.equal(page.shown.length, 0);
  page.storage.set("krk-analytics-consent-v2", choice(false));
  page.setBlocked(true); page.advance(10000);
  assert.equal(page.shown.length, 0);
  page.setBlocked(false); page.advance(14000);
  assert.equal(page.shown.length, 1);
  const html = page.shown[0].html;
  for (const link of ["https://groups.google.com/g/krk-flights-tester", "https://play.google.com/apps/testing/flights.krk.app", "https://play.google.com/store/apps/details?id=flights.krk.app"]) assert.ok(html.includes(link));
  assert.ok(html.includes("Pomóż mi przetestować apkę"));
  assert.equal((html.match(/target="_blank"/g) ?? []).length, 3);
  page.shown[0].close();
  assert.equal(page.shown.length, 0);
  assert.ok(page.storage.has("krk-android-test-invite-dismissed"));
});

test("invitation respects dismissal, iOS and expired consent", () => {
  const ios = simulation("iPhone", choice(true)); ios.advance(30000); assert.equal(ios.shown.length, 0);
  const recent = simulation("Desktop", choice(true), "en", epoch - 29 * day); recent.advance(30000); assert.equal(recent.shown.length, 0);
  const later = simulation("Desktop", choice(true), "en", epoch - 31 * day); later.advance(12000); assert.match(later.shown[0].html, /Help me test the app/);
  const expired = simulation("Android", choice(true, epoch - 181 * day)); expired.advance(30000); assert.equal(expired.shown.length, 0);
});

test("only homepages load the invitation", () => {
  const page = readFileSync("prototypes/claude/nowa.html", "utf8");
  for (const path of ["/pl", "/en", "/pl/mgla-balice"]) {
    const html = decorateClaudeDocument(page, path === "/en" ? "en" : "pl", { path, kind: path === "/pl/mgla-balice" ? "guide" : "home" });
    assert.equal(html.includes("/claude-preview/android-test-invite.js"), path !== "/pl/mgla-balice");
  }
});
