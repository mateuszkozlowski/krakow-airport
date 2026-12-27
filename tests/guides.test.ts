import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  guideIds,
  guidePath,
  guideBySlug,
  guides,
  reviewedAt,
} from "../src/lib/guides";
import { translatedPath } from "../src/lib/routes";
import { airHelpUrls } from "../src/lib/partners";
import { slugs as weatherSlugs } from "../src/lib/weather/copy";
import sitemap from "../src/app/sitemap";
import { updatedPages } from "../src/lib/page-dates";
import { claudeRoutes } from "../src/lib/claude-routes";
import config from "../next.config";

test("every guide has a complete translation, unique sections and matching language paths", () => {
  for (const locale of ["pl", "en"] as const) {
    const slugs = new Set<string>();
    for (const id of guideIds) {
      const guide = guides[locale][id];
      assert(!slugs.has(guide.slug));
      slugs.add(guide.slug);
      assert.equal(guidePath(locale, id), `/${locale}/${guide.slug}`);
      assert.equal(guideBySlug(locale, guide.slug)?.id, id);
      assert.equal(
        new Set(guide.sections.map((section) => section.id)).size,
        guide.sections.length,
      );
      assert(guide.sections.length >= 4);
      assert(guide.answer.length > 100 && guide.description.length > 60);
      assert(
        guide.sources.every(
          (source) => new URL(source.href).protocol === "https:",
        ),
      );
      assert(
        guide.related.every(
          (related) => guides[locale][related] && related !== id,
        ),
      );
      assert(
        !JSON.stringify(guide).includes("—"),
        "Guide copy contains an em dash",
      );
      const other = locale === "pl" ? "en" : "pl";
      assert.equal(
        translatedPath(guidePath(locale, id), locale, other),
        guidePath(other, id),
      );
    }
  }
  assert.equal(translatedPath("/pl/poradniki", "pl", "en"), "/en/guides");
  assert.equal(translatedPath("/en/privacy", "en", "pl"), "/pl/prywatnosc");
});

test("guide tables have nonempty captions distinct from their section headings", () => {
  for (const locale of ["pl", "en"] as const) {
    for (const id of guideIds) {
      for (const section of guides[locale][id].sections) {
        if (!section.table) continue;
        assert(section.table.caption.trim(), `${locale}/${id}: unnamed table`);
        assert.notEqual(
          section.table.caption,
          section.title,
          `${locale}/${id}: table caption repeats its heading`,
        );
      }
    }
  }
});

test("contextual guide links resolve to real local pages and section anchors", () => {
  for (const locale of ["pl", "en"] as const) {
    const localPaths = new Set([
      `/${locale}`,
      guidePath(locale),
      ...guideIds.map((id) => guidePath(locale, id)),
      ...Object.values(weatherSlugs[locale]).map(
        (slug) => `/${locale}/${slug}`,
      ),
    ]);
    for (const id of guideIds) {
      const contextualLinks = guides[locale][id].sections.flatMap(
        (section) => section.links ?? [],
      );
      assert(contextualLinks.some((link) => link.href.startsWith("/")));
      for (const link of contextualLinks) {
        assert(link.label.trim(), `${id}: an unlabeled link`);
        if (!link.href.startsWith("/")) {
          assert.equal(new URL(link.href).protocol, "https:");
          continue;
        }
        const url = new URL(link.href, "https://www.krk.flights");
        assert(localPaths.has(url.pathname), `${id}: ${link.href}`);
        if (url.hash) {
          const target = guideIds
            .map((targetId) => guides[locale][targetId])
            .find((guide) => guidePath(locale, guide.id) === url.pathname);
          assert(
            target?.sections.some((section) => `#${section.id}` === url.hash),
            `${id}: missing section ${link.href}`,
          );
        }
      }
    }
  }
});

test("the sitemap lists guides once, with language alternates, and omits the retired planner", () => {
  const entries = sitemap();
  const urls = entries.map((entry) => entry.url);
  assert.equal(new Set(urls).size, urls.length);
  for (const route of claudeRoutes)
    assert(urls.includes(`https://www.krk.flights${route.path}`));
  assert(urls.includes("https://www.krk.flights/pl/odwolany-lot"));
  assert(urls.includes("https://www.krk.flights/en/hotel-and-meals"));
  for (const old of [
    "/pl/dojazd",
    "/en/transport",
    "/en/late-night",
    "/en/early-flight",
    "/en/airport-to-zakopane",
  ])
    assert(!urls.includes(`https://www.krk.flights${old}`));
  for (const entry of entries) {
    assert(entry.alternates?.languages?.["pl-PL"]);
    assert(entry.alternates?.languages?.["en-GB"]);
    assert.equal(
      entry.alternates?.languages?.["x-default"],
      entry.alternates?.languages?.["pl-PL"],
    );
    const locale = new URL(entry.url).pathname.startsWith("/pl") ? "pl" : "en";
    const path = new URL(entry.url).pathname;
    for (const targetLocale of ["pl", "en"] as const) {
      const alternate = `https://www.krk.flights${translatedPath(path, locale, targetLocale)}`;
      assert(urls.includes(alternate));
      assert.equal(
        entry.alternates?.languages?.[
          targetLocale === "pl" ? "pl-PL" : "en-GB"
        ],
        alternate,
      );
    }
  }
});

test("sitemap review dates describe reviewed guides rather than every site page", () => {
  assert.match(reviewedAt, /^\d{4}-\d{2}-\d{2}$/);
  assert(new Date(reviewedAt).getTime() <= Date.now());
  for (const date of Object.values(updatedPages)) {
    assert.match(date, /^\d{4}-\d{2}-\d{2}$/);
    assert(date >= reviewedAt);
  }
  for (const entry of sitemap())
    assert.equal(entry.lastModified, updatedPages[new URL(entry.url).pathname]);
  for (const route of claudeRoutes.filter((item) => item.kind === "guide"))
    assert(updatedPages[route.path], route.path);
  for (const path of ["/pl", "/en", "/pl/o-stronie", "/en/about"])
    assert.equal(updatedPages[path], undefined);
});

test("the recovered partner link retains its identity and disclosures sit beside the offer", () => {
  for (const [locale, host, path, bid] of [
    ["pl", "www.airhelp.pl", "/", "2f59c947"],
    ["en", "www.airhelp.com", "/en-int/", "7f1ca9fa"],
  ] as const) {
    const url = new URL(airHelpUrls[locale]);
    assert.equal(url.protocol, "https:");
    assert.equal(url.hostname, host);
    assert.equal(url.pathname, path);
    assert.equal(url.searchParams.get("a_aid"), "krkflights");
    assert.equal(url.searchParams.get("a_bid"), bid);
    assert.equal(url.searchParams.get("utm_campaign"), "aff-krkflights");
    assert.equal(url.searchParams.get("utm_medium"), "affiliate");
    assert.equal(url.searchParams.get("utm_source"), "pap");
    assert.equal(url.searchParams.get("utm_content"), "");
    const files = locale === "pl"
      ? ["opozniony-lot", "odwolany-lot", "prawa-pasazera"]
      : ["delayed-flight", "cancelled-flight", "passenger-rights"];
    for (const file of files) {
      const html = readFileSync(`prototypes/claude/${file}.html`, "utf8");
      const affiliate = html.match(/<a\b[^>]*href="([^"]*a_aid=[^"]*)"[^>]*>/);
      assert.ok(affiliate, file);
      assert.equal(affiliate[1].replaceAll("&amp;", "&"), airHelpUrls[locale], file);
      assert.match(affiliate[0], /rel="[^"]*sponsored/);
      const offerBlock = html.match(/<aside class="ah"[^>]*>[\s\S]*?<\/aside>/)?.[0];
      assert.ok(offerBlock, file);
      assert.match(offerBlock, locale === "pl" ? /Reklama · link partnerski/ : /Advertisement · affiliate link/);
      assert.match(offerBlock, locale === "pl" ? /bez prowizji/ : /without a commission/);
      assert.match(offerBlock, /35%/);
      assert.match(offerBlock, /50%/);
      assert.ok(offerBlock.indexOf('class="ah-self"') < offerBlock.indexOf('a_aid='), file);
      assert.match(offerBlock, locale === "pl" ? /href="(?:prawa-pasazera\.html)?#samodzielnie"/ : /href="(?:passenger-rights\.html)?#direct"/);
      assert.doesNotMatch(offerBlock, /mogę otrzymać prowizję|I may earn a commission/);
    }
  }
  const offer = readFileSync("src/components/guides/AirHelpOffer.tsx", "utf8");
  assert(offer.includes('rel="sponsored noopener noreferrer"'));
  assert(offer.includes("Reklama · link partnerski"));
  assert(offer.includes("35%") && offer.includes("50%"));
  assert(offer.includes("bez prowizji"));
});

test("retired transport links redirect to useful content without a timetable refresh cron", async () => {
  const redirects = await config.redirects?.();
  assert.equal(redirects?.length, 8);
  assert(
    redirects?.some(
      (item) =>
        item.source === "/pl/lot-rano" &&
        item.destination === "/pl/mgla-balice",
    ),
  );
  for (const [source, destination] of [
    ["/pl/dojazd", "/pl/dojazd-balice"],
    ["/pl/dojazd-noca", "/pl/dojazd-balice"],
    ["/en/transport", "/en/getting-to-krakow-airport"],
    ["/en/late-night", "/en/getting-to-krakow-airport"],
  ])
    assert(
      redirects?.some(
        (item) =>
          item.source === source &&
          item.destination === destination &&
          "permanent" in item && item.permanent,
      ),
      source,
    );
  const vercel = JSON.parse(readFileSync("vercel.json", "utf8"));
  assert.equal(vercel.crons.length, 1);
  assert.equal(vercel.crons[0].path, "/api/weather/collect");
});
