import type { Locale } from "./weather/model";
export const informationSlugs = {
  pl: { about: "o-stronie", privacy: "prywatnosc" },
  en: { about: "about", privacy: "privacy" },
} as const;
export type InformationKind = "about" | "privacy";
export function informationKind(locale: Locale, slug: string) {
  return (Object.keys(informationSlugs[locale]) as InformationKind[]).find(
    (key) => informationSlugs[locale][key] === slug,
  );
}
export function informationTitle(locale: Locale, kind: InformationKind) {
  return kind === "about"
    ? locale === "pl"
      ? "O stronie i kontakt"
      : "About and contact"
    : locale === "pl"
      ? "Prywatność"
      : "Privacy";
}
