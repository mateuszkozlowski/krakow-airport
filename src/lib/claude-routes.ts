import type { Locale } from "./weather/model";

// These are the actual filenames in the supplied prototype package.
export const claudeGuides = [
  ["mgla-balice", "fog-at-krakow-airport"],
  ["odwolany-lot", "cancelled-flight"],
  ["opozniony-lot", "delayed-flight"],
  ["przekierowany-lot", "diverted-flight"],
  ["hotel-i-posilki", "hotel-and-meals"],
  ["prawa-pasazera", "passenger-rights"],
  ["kiedy-mgla-balice", "fog-season-krakow-airport"],
  ["ils-balice", "ils-krakow-airport"],
  ["ile-wczesniej-na-lotnisku", "how-early-krakow-airport"],
  ["dojazd-balice", "getting-to-krakow-airport"],
  ["parking-balice", "krakow-airport-parking"],
  ["burza-snieg-wiatr", "storms-snow-wind-flights"],
] as const;
export type ClaudeRoute = {
  path: string;
  alternate: string;
  locale: Locale;
  filename: string;
  kind: "home" | "index" | "guide" | "info" | "quality";
};
export const claudeRoutes: ClaudeRoute[] = [
  {
    path: "/pl",
    alternate: "/en",
    locale: "pl",
    filename: "nowa.html",
    kind: "home",
  },
  {
    path: "/en",
    alternate: "/pl",
    locale: "en",
    filename: "home.html",
    kind: "home",
  },
  {
    path: "/pl/poradniki",
    alternate: "/en/guides",
    locale: "pl",
    filename: "poradniki.html",
    kind: "index",
  },
  {
    path: "/en/guides",
    alternate: "/pl/poradniki",
    locale: "en",
    filename: "guides.html",
    kind: "index",
  },
  {
    path: "/pl/metodologia",
    alternate: "/en/methodology",
    locale: "pl",
    filename: "metodologia.html",
    kind: "info",
  },
  {
    path: "/en/methodology",
    alternate: "/pl/metodologia",
    locale: "en",
    filename: "methodology.html",
    kind: "info",
  },
  {
    path: "/pl/o-stronie",
    alternate: "/en/about",
    locale: "pl",
    filename: "o-stronie.html",
    kind: "info",
  },
  {
    path: "/en/about",
    alternate: "/pl/o-stronie",
    locale: "en",
    filename: "about.html",
    kind: "info",
  },
  {
    path: "/pl/aplikacja",
    alternate: "/en/android-app",
    locale: "pl",
    filename: "aplikacja.html",
    kind: "info",
  },
  {
    path: "/en/android-app",
    alternate: "/pl/aplikacja",
    locale: "en",
    filename: "android-app.html",
    kind: "info",
  },
  {
    path: "/pl/prywatnosc",
    alternate: "/en/privacy",
    locale: "pl",
    filename: "prywatnosc.html",
    kind: "info",
  },
  {
    path: "/en/privacy",
    alternate: "/pl/prywatnosc",
    locale: "en",
    filename: "privacy.html",
    kind: "info",
  },
  {
    path: "/pl/jakosc-prognozy",
    alternate: "/en/forecast-quality",
    locale: "pl",
    filename: "jakosc-prognozy.html",
    kind: "quality",
  },
  {
    path: "/en/forecast-quality",
    alternate: "/pl/jakosc-prognozy",
    locale: "en",
    filename: "forecast-quality.html",
    kind: "quality",
  },
  ...claudeGuides.flatMap(([pl, en]) => [
    {
      path: `/pl/${pl}`,
      alternate: `/en/${en}`,
      locale: "pl" as const,
      filename: `${pl}.html`,
      kind: "guide" as const,
    },
    {
      path: `/en/${en}`,
      alternate: `/pl/${pl}`,
      locale: "en" as const,
      filename: `${en}.html`,
      kind: "guide" as const,
    },
  ]),
];
export function claudeRoute(path: string) {
  return claudeRoutes.find((route) => route.path === path);
}
