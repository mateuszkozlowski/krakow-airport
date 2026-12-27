import { currentView } from "./current-view";
import type { Locale, Observation, Snapshot } from "./model";
import { runwayVisibility } from "./presentation";
import { validRvrReadings } from "./rvr";
import { visibilityTrend } from "./visibility-trend";

export type WeatherInsights = {
  trend: string | null;
  cloudTrend: string | null;
  rvr: string | null;
  rvrMarker: { value: number } | null;
};

// A clear or missing ceiling is not a measured cloud height. Reuse the same
// coverage and freshness checks as visibility; ceiling values remain in feet.
function ceilingTrend(history: Observation[], observed: Observation | null, now: string) {
  const ceilingAsValue = (o: Observation): Observation => ({
    ...o, conditions: { ...o.conditions, visibility: o.conditions.ceiling },
  });
  return visibilityTrend(history.map(ceilingAsValue), observed && ceilingAsValue(observed), now);
}

type Trend = NonNullable<ReturnType<typeof visibilityTrend>>;
function describeTrend(trend: Trend | null, locale: Locale, clouds: boolean): string | null {
  if (!trend || trend.direction === "steady") return null;
  const duration = trend.minutes % 60 === 0
    ? locale === "pl" ? `${trend.minutes / 60} godz.` : `${trend.minutes / 60} hr`
    : `${trend.minutes} min`;
  const arrow = { improving: "↑", worsening: "↓", variable: "↕" }[trend.direction];
  const label = locale === "pl"
    ? clouds
      ? { improving: "podniosły się", worsening: "obniżyły się", variable: "zmieniały wysokość" }[trend.direction]
      : { improving: "wzrosła", worsening: "spadła", variable: "zmieniała się" }[trend.direction]
    : clouds
      ? { improving: "cloud base rose", worsening: "cloud base fell", variable: "cloud base varied" }[trend.direction]
      : { improving: "rose", worsening: "fell", variable: "varied" }[trend.direction];
  return locale === "pl" ? `${arrow} ${label} w ciągu ${duration}` : `${arrow} ${label} over ${duration}`;
}

export function weatherInsights(snapshot: Snapshot, locale: Locale, now: number): WeatherInsights {
  const fresh = currentView(snapshot, "arrival", locale, now).fresh;
  const at = fresh ? new Date(now).toISOString() : "";
  const trend = fresh ? visibilityTrend(snapshot.history, snapshot.observed, at) : null;
  const clouds = fresh ? ceilingTrend(snapshot.history, snapshot.observed, at) : null;
  const readings = fresh ? snapshot.observed?.conditions.rvr ?? [] : [];
  const valid = validRvrReadings(readings);
  const rvr = valid.length
    ? `${locale === "pl" ? "Wzdłuż pasa" : "Along runway"} ${valid.map((r) => {
      const direction = r.trend === "U" ? "↑" : r.trend === "D" ? "↓" : "";
      return `${r.runway}: ${runwayVisibility(r, locale)}${direction ? locale === "pl" ? ` ${direction} w ciągu 10 min przed pomiarem` : ` ${direction} over 10 min before the report` : ""}`;
    }).join(" · ")}`
    : null;
  // Only an exact, single reading for runway 25 can be placed at a precise
  // distance in this runway-25 illustration. Bounds and ranges stay as text.
  const one = valid.length === 1 ? valid[0] : null;
  const rvrMarker = one && one.runway === "25" && one.max === null && one.minQualifier === null && one.min <= 1500 ? { value: one.min } : null;
  return { trend: describeTrend(trend, locale, false), cloudTrend: describeTrend(clouds, locale, true), rvr, rvrMarker };
}
