import type { Locale } from "./weather/model";

export const guideIds = [
  "fog",
  "cancelled",
  "delay",
  "diverted",
  "care",
  "rights",
] as const;
export type GuideId = (typeof guideIds)[number];
const slugs: Record<Locale, Record<GuideId, string>> = {
  pl: {
    fog: "mgla-balice",
    cancelled: "odwolany-lot",
    delay: "opozniony-lot",
    diverted: "przekierowany-lot",
    care: "hotel-i-posilki",
    rights: "prawa-pasazera",
  },
  en: {
    fog: "fog-at-krakow-airport",
    cancelled: "cancelled-flight",
    delay: "delayed-flight",
    diverted: "diverted-flight",
    care: "hotel-and-meals",
    rights: "passenger-rights",
  },
};
export function guidePath(locale: Locale, id?: GuideId) {
  return id
    ? `/${locale}/${slugs[locale][id]}`
    : `/${locale}/${locale === "pl" ? "poradniki" : "guides"}`;
}
export function guideIdFromSlug(locale: Locale, slug: string) {
  return guideIds.find((id) => slugs[locale][id] === slug);
}
