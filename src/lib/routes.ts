import { slugs } from "./weather/copy";
import { claudeRoute } from "./claude-routes";
import { guideIdFromSlug, guidePath } from "./guide-paths";
import { informationSlugs } from "./site-pages";
import type { Locale } from "./weather/model";
export function translatedPath(pathname: string, from: Locale, to: Locale) {
  const custom = claudeRoute(pathname);
  if (custom) return custom.locale === to ? custom.path : custom.alternate;
  const slug = pathname.split("/")[2];
  if (pathname === guidePath(from)) return guidePath(to);
  const guide = guideIdFromSlug(from, slug);
  if (guide) return guidePath(to, guide);
  const infoKey = Object.entries(informationSlugs[from]).find(
    ([, value]) => value === slug,
  )?.[0] as "about" | "privacy" | undefined;
  if (infoKey) return `/${to}/${informationSlugs[to][infoKey]}`;
  const key = Object.entries(slugs[from]).find(
    ([, value]) => value === slug,
  )?.[0] as keyof typeof slugs.pl | undefined;
  return `/${to}${key ? "/" + slugs[to][key] : ""}`;
}
