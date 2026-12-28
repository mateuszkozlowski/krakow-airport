import { test } from "node:test";
import assert from "node:assert/strict";
import { runInNewContext } from "node:vm";
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { claudeRoutes } from "../src/lib/claude-routes";
import { addAppPromo } from "../src/lib/app/promo";
import { appRelease } from "../src/lib/app/release";
import { decorateClaudeDocument } from "../src/lib/weather/claude-preview";

const read = (name: string) => readFileSync(`prototypes/claude/${name}`, "utf8");

test("every page links to the app, and the section is only on the Polish home page", () => {
  for (const r of claudeRoutes) {
    const html = addAppPromo(read(r.filename), r.path, r.locale);
    const own = r.path === "/pl/aplikacja" || r.path === "/en/android-app";
    assert.ok(own || html.includes(r.locale === "pl" ? "aplikacja.html?z=stopka" : "android-app.html?z=stopka"), r.path);
    assert.equal((html.match(/id="aplikacja"><div class="apka-t">/g) ?? []).length, r.path === "/pl" ? 1 : 0, r.path);
    assert.equal(html.includes("/claude-preview/aplikacja.js"), r.locale === "pl" || r.path === "/en/android-app", r.path);
  }
  for (const f of ["mgla-balice", "kiedy-mgla-balice", "burza-snieg-wiatr", "ile-wczesniej-na-lotnisku"])
    assert.ok(addAppPromo(read(`${f}.html`), `/pl/${f}`, "pl").includes("aplikacja.html?z=poradnik"), f);
});

test("app promotion sends analytics events only with a current explicit consent", () => {
  const script = readFileSync("public/claude-preview/aplikacja.js", "utf8");
  for (const [saved, expected] of [
    [null, 0],
    [JSON.stringify({ version: 1, analytics: false, updatedAt: Date.now() }), 0],
    [JSON.stringify({ version: 1, analytics: true, updatedAt: Date.now() - 181 * 86400000 }), 0],
    [JSON.stringify({ version: 1, analytics: true, updatedAt: Date.now() }), 1],
  ] as const) {
    const listeners: Record<string, (event: unknown) => void> = {};
    const events: unknown[][] = [];
    runInNewContext(script, {
      navigator: { userAgent: "desktop", platform: "Linux" },
      document: {
        documentElement: { classList: { add() {} } },
        addEventListener(type: string, handler: (event: unknown) => void) { listeners[type] = handler; },
        getElementById() { return null; },
        querySelector() { return null; },
      },
      window: { gtag: (...args: unknown[]) => events.push(args) },
      localStorage: { getItem: () => saved },
      location: { search: "" }, URL, URLSearchParams,
      matchMedia: () => ({ matches: true }),
    });
    listeners.click({ target: { closest: () => ({ href: "https://www.krk.flights/pl/aplikacja?z=karta" }) } });
    assert.equal(events.length, expected);
  }
});

test("the app page offers the download at the top and in the instructions, and the privacy anchors exist", () => {
  for (const [path, anchor, policy] of [["/pl/aplikacja", "/pl/prywatnosc#aplikacja", "prywatnosc.html"], ["/en/android-app", "/en/privacy#app", "privacy.html"]] as const) {
    const r = claudeRoutes.find((x) => x.path === path)!;
    const html = decorateClaudeDocument(read(r.filename), r.locale, { ...r, production: true });
    assert.equal((html.match(/href="\/api\/app\/pobierz\?z=strona"/g) ?? []).length, 2);
    assert.doesNotMatch(html, /\{\{|<!--(?:apk|play)/);
    assert.ok(html.includes(anchor));
    assert.ok(read(policy).includes(`<section id="${anchor.split("#")[1]}">`));
    assert.ok(html.includes(`<link rel="canonical" href="https://www.krk.flights${path}">`));
  }
});

test("the notice keeps its own rule in the stylesheet", () => {
  const css = readFileSync("public/claude-preview/aplikacja.css", "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
  assert.match(css, /\}\s*\.apka-c\{position:fixed/);
  assert.match(css, /\.ios \.apka\{display:none!important\}/);
});

test("the app page speaks to Android, to a computer and to an iPhone", () => {
  for (const f of ["aplikacja", "android-app"]) {
    const html = read(`${f}.html`);
    assert.ok(html.includes('class="apka-q"') && html.includes('class="ap-i"'), f);
    for (const [, src] of html.matchAll(/src="(\/claude-preview\/aplikacja\/[^"]+)"/g)) assert.ok(existsSync(`public${src}`), src);
  }
});

// Phones refuse an APK that differs from wersja.json, so nobody would get the update.
test("wersja.json describes the published APK", () => {
  const apk = readFileSync("public/pobierz/krk-flights.apk");
  const v = JSON.parse(readFileSync("public/pobierz/wersja.json", "utf8"));
  assert.equal(v.size, apk.length);
  assert.equal(v.sha256, createHash("sha256").update(apk).digest("hex"));
  assert.ok(Number.isInteger(v.versionCode) && v.versionCode >= 4);
  assert.match(v.versionName, /^[0-9.]{1,12}$/);
  assert.equal(appRelease.version, v.versionName);
});
