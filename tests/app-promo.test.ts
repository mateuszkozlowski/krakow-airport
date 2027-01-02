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

test("every page links to the app, and both home pages have the section", () => {
  for (const r of claudeRoutes) {
    const html = addAppPromo(read(r.filename), r.path, r.locale);
    const pl = r.locale === "pl", page = pl ? "aplikacja.html" : "android-app.html";
    const own = r.path === "/pl/aplikacja" || r.path === "/en/android-app";
    assert.ok(own || html.includes(`${page}?z=stopka`), r.path);
    assert.ok(html.includes(`${page}?z=menu`), r.path);
    assert.ok(!html.includes(`${pl ? "android-app.html" : "aplikacja.html"}?z=`), r.path);
    assert.equal((html.match(/<div class="apka-t">/g) ?? []).length, r.path === "/pl" || r.path === "/en" ? 1 : 0, r.path);
    assert.equal((html.match(/\/claude-preview\/aplikacja\.js/g) ?? []).length, 1, r.path);
    for (const [, src] of html.matchAll(/src="(\/claude-preview\/aplikacja\/[^"]+)"/g)) {
      assert.ok(existsSync(`public${src}`), src);
      // Screenshots and QR codes must match the language of the page.
      assert.equal(/-en\.(?:webp|svg)$/.test(src), !pl, `${r.path} ${src}`);
    }
  }
  for (const path of ["/pl/mgla-balice", "/pl/kiedy-mgla-balice", "/pl/burza-snieg-wiatr", "/pl/ile-wczesniej-na-lotnisku", "/en/fog-at-krakow-airport", "/en/fog-season-krakow-airport", "/en/storms-snow-wind-flights", "/en/how-early-krakow-airport"]) {
    const r = claudeRoutes.find((x) => x.path === path)!;
    assert.ok(addAppPromo(read(r.filename), path, r.locale).includes("?z=poradnik"), path);
  }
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

test("the notice stays in the page and never covers it", () => {
  const css = readFileSync("public/claude-preview/aplikacja.css", "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
  assert.doesNotMatch(css, /\.apka-c[^{]*\{[^}]*position:fixed/);
  for (const file of ["nowa", "home"]) assert.match(read(`${file}.html`), /<dl class="dt" id="dt"><\/dl>[\s\S]*<div id="note"><\/div>\s*<(?:div|section|aside) class="mo/);
  assert.match(css, /\.ios \.apka\{display:none!important\}/);
});

test("the app page speaks to Android, to a computer and to an iPhone", () => {
  for (const f of ["aplikacja", "android-app"]) {
    const html = read(`${f}.html`);
    assert.ok(html.includes('class="apka-q"') && html.includes('class="ap-i"'), f);
    for (const [, src] of html.matchAll(/src="(\/claude-preview\/aplikacja\/[^"]+)"/g)) assert.ok(existsSync(`public${src}`), src);
  }
});

// The menu, the footer and the skip link come from one place, so a new page gets them without any work.
test("every page marks its place in the menu and has the same footer and a skip link", () => {
  for (const r of claudeRoutes) {
    const html = decorateClaudeDocument(read(r.filename), r.locale, { ...r, production: true });
    const header = html.match(/<header\b[\s\S]*?<\/header>/)![0];
    const index = r.locale === "pl" ? "/pl/poradniki" : "/en/guides", app = r.locale === "pl" ? "/pl/aplikacja" : "/en/android-app";
    const marked = [...header.matchAll(/<a aria-current="(page|true)"[^>]*href="([^"?]+)/g)].map((m) => `${m[1]} ${m[2]}`);
    assert.deepEqual(marked, r.kind === "guide" ? [`true ${index}`] : r.path === index || r.path === app ? [`page ${r.path}`] : [], r.path);
    assert.equal((html.match(/<footer class="ap-ft(?: w)?">/g) ?? []).length, 1, r.path);
    assert.ok(html.includes(`<body><a class="skip" href="${r.path}#tresc">`), r.path);
    assert.equal((html.match(/id="tresc"/g) ?? []).length, 1, r.path);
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
