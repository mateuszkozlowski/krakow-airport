import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import sitemap from "../src/app/sitemap";
import { claudeRoutes } from "../src/lib/claude-routes";
import { decorateClaudeDocument } from "../src/lib/weather/claude-preview";

// Check the public, decorated documents, including links added by shared components.
test("every sitemap page has valid localized internal links and anchors", () => {
  const paths = new Set(sitemap().map((entry) => new URL(entry.url).pathname));
  const docs = new Map<string, { html: string; ids: Set<string> }>();
  for (const path of paths) {
    const route = claudeRoutes.find((item) => item.path === path);
    assert.ok(route, `sitemap route has no page: ${path}`);
    const template = readFileSync(`prototypes/claude/${route.filename}`, "utf8");
    const html = decorateClaudeDocument(template, route.locale, { ...route, production: true })
      .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "")
      .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, "");
    const ids = new Set([...html.matchAll(/\b(?:id|name)=["']([^"']+)["']/g)].map((match) => match[1]));
    docs.set(path, { html, ids });
  }
  const errors: string[] = [];
  for (const [path, { html }] of docs) {
    const route = claudeRoutes.find((item) => item.path === path)!;
    const baseHref = html.match(/<base\b[^>]*\bhref=["']([^"']+)["']/i)?.[1];
    const base = new URL(baseHref ?? path, `https://www.krk.flights${path}`);
    for (const match of html.matchAll(/<a\b[^>]*\bhref=["']([^"']*)["'][^>]*>/gi)) {
      const href = match[1].replaceAll("&amp;", "&");
      if (!href || /^(?:mailto:|tel:)/i.test(href)) continue;
      let url: URL;
      try { url = new URL(href, base); }
      catch { errors.push(`${path}: invalid link ${href}`); continue; }
      if (!["www.krk.flights", "krk.flights"].includes(url.hostname)) continue;
      // Download is an API endpoint, not an indexable page.
      if (url.pathname === "/api/app/pobierz") {
        if (!existsSync("src/app/api/app/pobierz/route.ts")) errors.push(`${path}: missing download endpoint ${href}`);
        continue;
      }
      const target = docs.get(url.pathname);
      if (!target) { errors.push(`${path}: missing page ${href}`); continue; }
      const switchLanguage = /\blang=["'](?:pl|en)["']/i.test(match[0]) && url.pathname === route.alternate;
      if (!switchLanguage && !url.pathname.startsWith(`/${route.locale}`)) errors.push(`${path}: wrong language ${href}`);
      if (url.hash) {
        const fragment = decodeURIComponent(url.hash.slice(1));
        if (!target.ids.has(fragment)) errors.push(`${path}: missing anchor ${href}`);
      }
    }
  }
  assert.deepEqual(errors, []);
});

test("same-page links preserve and safely encode the app source query", () => {
  for (const [path, anchor] of [["/pl/aplikacja", "instalacja"], ["/en/android-app", "install"]] as const) {
    const route = claudeRoutes.find((item) => item.path === path)!;
    const template = readFileSync(`prototypes/claude/${route.filename}`, "utf8");
    const html = decorateClaudeDocument(template, route.locale, {
      ...route, production: true, search: '?z=menu&note=%22%3E%3Csvg%3E',
    });
    assert.ok(html.includes(`href="${path}?z=menu&amp;note=%22%3E%3Csvg%3E#${anchor}"`), path);
    assert.doesNotMatch(html, /href="[^"]*<svg>/);
  }
});
