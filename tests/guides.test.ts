import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { guideIds, guidePath, guideBySlug, guides } from "../src/lib/guides";
import { translatedPath } from "../src/lib/routes";
import { airHelpUrl } from "../src/lib/partners";
import sitemap from "../src/app/sitemap";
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

test("the sitemap lists guides once, with language alternates, and omits the retired planner", () => {
  const entries = sitemap();
  const urls = entries.map((entry) => entry.url);
  assert.equal(new Set(urls).size, urls.length);
  assert.equal(urls.length, 24);
  assert(urls.includes("https://www.krk.flights/pl/odwolany-lot"));
  assert(urls.includes("https://www.krk.flights/en/hotel-and-meals"));
  assert(
    !urls.some((url) =>
      /dojazd|transport|late-night|early-flight|zakopane/.test(url),
    ),
  );
  for (const entry of entries) {
    assert(entry.alternates?.languages?.["pl-PL"]);
    assert(entry.alternates?.languages?.["en-GB"]);
  }
});

test("the recovered partner link retains its identity and disclosures sit beside the offer", () => {
  const url = new URL(airHelpUrl);
  assert.equal(url.protocol, "https:");
  assert.equal(url.hostname, "www.airhelp.com");
  assert.equal(url.searchParams.get("a_aid"), "krkflights");
  assert.equal(url.searchParams.get("a_bid"), "2f59c947");
  assert.equal(url.searchParams.get("utm_campaign"), "aff-krkflights");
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
  const vercel = JSON.parse(readFileSync("vercel.json", "utf8"));
  assert.equal(vercel.crons.length, 1);
  assert.equal(vercel.crons[0].path, "/api/weather/collect");
});
