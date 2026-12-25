import type { Metadata } from "next";
import { seo, site } from "@/lib/seo";
import { text } from "./copy";
import type { Level, Locale, Operation, Period, Snapshot } from "./model";
import { flightOutlook } from "./presentation";
import { formatTime, warsawToUtc } from "./time";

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

type ForecastSnapshot = Pick<Snapshot, "forecast" | "sources" | "taf">;

function freshForecast(
  snapshot: ForecastSnapshot,
  period: Period,
  now: number,
  at: number,
) {
  const minute = 60000;
  const source = snapshot.sources[period.source === "TAF" ? "taf" : "model"];
  const fetchedAge = now - Date.parse(source.fetchedAt ?? "");
  if (
    source.state !== "fresh" ||
    !Number.isFinite(fetchedAge) ||
    fetchedAge < 0
  )
    return false;
  if (period.source === "model") return fetchedAge < 60 * minute;
  const issuedAge = now - Date.parse(snapshot.taf?.issued ?? "");
  const end = Date.parse(snapshot.taf?.end ?? "");
  return (
    fetchedAge <= 30 * minute &&
    Number.isFinite(issuedAge) &&
    issuedAge >= 0 &&
    issuedAge <= 12 * 60 * minute &&
    end > now &&
    at < end
  );
}

// Shared source/coverage gate for page and share-card assessments.
export function shareForecastPeriod(
  snapshot: ForecastSnapshot,
  selected: string | null,
  now: number,
): Period | null {
  const at = Date.parse(selected ?? "");
  if (
    !Number.isFinite(now) ||
    !Number.isFinite(at) ||
    at < now ||
    at > now + 48 * 3600000
  )
    return null;
  const period = snapshot.forecast.find((candidate) => {
    const start = Date.parse(candidate.start);
    const end = Date.parse(candidate.end);
    return (
      Number.isFinite(start) &&
      Number.isFinite(end) &&
      end > start &&
      start <= at &&
      at < end
    );
  });
  return period && freshForecast(snapshot, period, now, at) ? period : null;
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
  const outlook = flightOutlook(period, selection.operation, locale);
  return {
    kind: outlook.level === null ? "unknown" : "forecast",
    heading: tripHeading(selection, locale),
    message: outlook.message,
    level: outlook.level,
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
