import type { Metadata } from "next";
import { seo, site } from "@/lib/seo";
import { text } from "./copy";
import type { Level, Locale, Operation, Snapshot } from "./model";
import { passengerOutlook } from "./presentation";
import { formatTime, warsawToUtc } from "./time";
import { shareForecastPeriod } from "./forecast";

export { shareForecastPeriod } from "./forecast";

type QueryValue = string | string[] | undefined;
export type WeatherShareQuery = { at?: QueryValue; operation?: QueryValue };
export type WeatherShareSelection = {
  requested: boolean;
  at: string | null;
  operation: Operation;
};

export function weatherShareSelection(
  query: WeatherShareQuery,
): WeatherShareSelection {
  const operation = query.operation === "arrival" ? "arrival" : "departure";
  let at: string | null = null;
  if (typeof query.at === "string") {
    if (
      /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?Z$/.test(
        query.at,
      ) &&
      Number.isFinite(Date.parse(query.at))
    )
      at = new Date(query.at).toISOString();
    else if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(query.at)) {
      try {
        at = warsawToUtc(query.at);
      } catch {
        // An invalid or ambiguous local time cannot select a forecast.
      }
    }
  }
  return { requested: query.at !== undefined, at, operation };
}

function tripHeading(selection: WeatherShareSelection, locale: Locale) {
  return selection.at
    ? `${text[locale][selection.operation]} · ${formatTime(selection.at, locale, true)}`
    : locale === "pl"
      ? "Wybrana godzina lotu"
      : "Selected flight time";
}

export function weatherShareMetadata(
  locale: Locale,
  query: WeatherShareQuery,
): Metadata {
  const selection = weatherShareSelection(query);
  const title = selection.requested
    ? `${tripHeading(selection, locale)} · ${locale === "pl" ? "pogoda w Balicach" : "Kraków weather"}`
    : locale === "pl"
      ? "Mgła Balice i pogoda na lotnisku Kraków"
      : "Kraków Airport fog and travel weather";
  const description = selection.requested
    ? locale === "pl"
      ? "Widzialność, chmury i wiatr na wybraną godzinę podróży w Balicach. Prognoza pogody, nie status konkretnego lotu."
      : "Visibility, clouds and wind for your selected time at Kraków Airport. Weather guidance, not an individual flight status."
    : text[locale].description;
  const metadata = seo(locale, title, description, { pl: "/pl", en: "/en" });
  const image = new URL("/api/og", site);
  image.searchParams.set("lang", locale);
  image.searchParams.set("operation", selection.operation);
  if (selection.requested)
    image.searchParams.set("at", selection.at ?? "invalid");
  const sharedUrl = new URL(`/${locale}`, site);
  if (selection.requested) {
    sharedUrl.searchParams.set("at", selection.at ?? "invalid");
    sharedUrl.searchParams.set("operation", selection.operation);
  }
  return {
    ...metadata,
    openGraph: {
      ...metadata.openGraph,
      url: sharedUrl.toString(),
      images: [{ url: image.toString(), width: 1200, height: 630, alt: title }],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [{ url: image.toString(), alt: title }],
    },
  };
}

export type WeatherSharePreview = {
  kind: "generic" | "forecast" | "unknown";
  heading: string;
  message: string;
  level: Level | null;
};

export function weatherSharePreview(
  snapshot: Snapshot | null,
  selection: WeatherShareSelection,
  locale: Locale,
  now: number,
): WeatherSharePreview {
  if (!selection.requested)
    return {
      kind: "generic",
      heading:
        locale === "pl"
          ? "Pogoda na godzinę lotu"
          : "Weather for your flight time",
      message:
        locale === "pl"
          ? "Widzialność · chmury · wiatr"
          : "Visibility · clouds · wind",
      level: null,
    };
  const period = snapshot
    ? shareForecastPeriod(snapshot, selection.at, now)
    : null;
  const outlook = passengerOutlook(period, selection.operation, locale);
  return {
    kind: outlook.level === null ? "unknown" : "forecast",
    heading: tripHeading(selection, locale),
    message: outlook.tone === "visibility"
      ? `${outlook.message}. ${locale === "pl" ? "Wysokość chmur poznamy bliżej lotu." : "Cloud height will be known closer to the flight."}`
      : outlook.chance
        ? `${outlook.message} ${locale === "pl" ? `${outlook.chance}% szans na gorsze warunki.` : `${outlook.chance}% chance of worse conditions.`}`
        : outlook.message,
    // No reassuring green while a real chance of disruption remains.
    level:
      outlook.tone === "chance" ? null : (outlook.headline ?? outlook.level),
  };
}

export function weatherWebsiteSchema() {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "@id": `${site}/#website`,
    name: "KRK.flights",
    url: site,
    inLanguage: ["pl-PL", "en-GB"],
  };
}
