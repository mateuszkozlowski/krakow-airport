import type { MetadataRoute } from "next";
import { site } from "@/lib/seo";
import { claudeRoutes } from "@/lib/claude-routes";
import { updatedPages } from "@/lib/page-dates";
import { slugs } from "@/lib/weather/copy";
import { guideIds, guidePath } from "@/lib/guides";
import { informationSlugs } from "@/lib/site-pages";
import { translatedPath } from "@/lib/routes";

export default function sitemap(): MetadataRoute.Sitemap {
  return (["pl", "en"] as const).flatMap((locale) => {
    const paths = new Set([
      `/${locale}`,
      guidePath(locale),
      ...guideIds.map((id) => guidePath(locale, id)),
      ...claudeRoutes
        .filter((r) => r.locale === locale && r.kind === "guide")
        .map((r) => r.path),
      ...Object.values(slugs[locale]).map((slug) => `/${locale}/${slug}`),
      locale === "pl" ? "/pl/aplikacja" : "/en/android-app",
      ...Object.values(informationSlugs[locale]).map(
        (slug) => `/${locale}/${slug}`,
      ),
    ]);
    return [...paths].map((path) => ({
      url: `${site}${path}`,
      changeFrequency:
        path === `/${locale}` ? ("hourly" as const) : ("monthly" as const),
      ...(updatedPages[path] ? { lastModified: updatedPages[path] } : {}),
      alternates: {
        languages: {
          pl: `${site}${translatedPath(path, locale, "pl")}`,
          en: `${site}${translatedPath(path, locale, "en")}`,
          "x-default": `${site}${translatedPath(path, locale, "pl")}`,
        },
      },
    }));
  });
}
