import type { MetadataRoute } from "next";
import { site } from "@/lib/seo";
import { claudeRoutes } from "@/lib/claude-routes";
import { slugs } from "@/lib/weather/copy";
import { guideIds, guidePath, reviewedAt } from "@/lib/guides";
import { informationSlugs } from "@/lib/site-pages";
import { translatedPath } from "@/lib/routes";

// Dates record significant content changes, not deployment or weather refreshes.
const updatedPages: Record<string, string> = {
  "/pl/mgla-balice": "2026-12-26",
  "/en/fog-at-krakow-airport": "2026-12-26",
  "/pl/kiedy-mgla-balice": "2026-12-26",
  "/en/fog-season-krakow-airport": "2026-12-26",
  "/pl/ils-balice": "2026-12-26",
  "/en/ils-krakow-airport": "2026-12-26",
  "/pl/poradniki": "2026-12-26",
  "/en/guides": "2026-12-26",
  "/pl/jakosc-prognozy": "2026-12-26",
  "/en/forecast-quality": "2026-12-26",
};

export default function sitemap(): MetadataRoute.Sitemap {
  return (["pl", "en"] as const).flatMap((locale) => {
    const reviewedPaths = new Set([
      guidePath(locale),
      ...guideIds.map((id) => guidePath(locale, id)),
    ]);
    const paths = new Set([
      `/${locale}`,
      guidePath(locale),
      ...guideIds.map((id) => guidePath(locale, id)),
      ...claudeRoutes
        .filter((r) => r.locale === locale && r.kind === "guide")
        .map((r) => r.path),
      ...Object.values(slugs[locale]).map((slug) => `/${locale}/${slug}`),
      ...Object.values(informationSlugs[locale]).map(
        (slug) => `/${locale}/${slug}`,
      ),
    ]);
    return [...paths].map((path) => ({
      url: `${site}${path}`,
      changeFrequency:
        path === `/${locale}` ? ("hourly" as const) : ("monthly" as const),
      ...(updatedPages[path] || reviewedPaths.has(path)
        ? { lastModified: updatedPages[path] ?? reviewedAt }
        : {}),
      alternates: {
        languages: {
          "pl-PL": `${site}${translatedPath(path, locale, "pl")}`,
          "en-GB": `${site}${translatedPath(path, locale, "en")}`,
          "x-default": `${site}${translatedPath(path, locale, "pl")}`,
        },
      },
    }));
  });
}
