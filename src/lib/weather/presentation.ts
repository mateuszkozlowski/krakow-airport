import type {
  Assessment,
  Conditions,
  Level,
  Locale,
  Operation,
  Period,
  Rvr,
  Scenario,
} from "./model";
import { qualifyForecastAssessment } from "./engine";
import { possibleWorsening, timelineSegments } from "./timeline";

export function visibilityText(value: number | null, locale: Locale) {
  if (value === null) return "—";
  if (value === 0) return "<50 m";
  if (value >= 9999) return "≥10 km";
  if (value < 1000) return `${Math.round(value)} m`;
  return `${new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format(value / 1000)} km`;
}

export function timelineVisibilityLabels(periods: Period[], locale: Locale) {
  const labels: { at: number; until: number; value: string }[] = [];
  for (const segment of timelineSegments(periods)) {
    const reading = {
      at: Date.parse(segment.start),
      until: Date.parse(segment.end),
      period: segment.period,
    };
    const value = visibilityText(
      reading.period?.conditions.visibility ?? null,
      locale,
    );
    const previous = labels[labels.length - 1];
    if (previous?.value === value && previous.until === reading.at)
      previous.until = reading.until;
    else labels.push({ at: reading.at, until: reading.until, value });
  }
  return labels;
}

export function assessmentOutlook(
  assessment: Pick<Assessment, "level"> | null | undefined,
  locale: Locale,
  operation?: Operation,
) {
  const level = assessment?.level ?? null;
  if (level === null)
    return {
      level: null,
      message:
        locale === "pl"
          ? "Za mało danych do oceny."
          : "Not enough weather data.",
    };
  const messages = operation
    ? locale === "pl"
      ? operation === "arrival"
        ? ["Pogoda nie powinna utrudnić lądowania.", "Możliwe opóźnienia przylotów.", "Możliwe poważne utrudnienia przy lądowaniu.", "Pogoda może uniemożliwić lądowanie."]
        : ["Pogoda nie powinna utrudnić startu.", "Możliwe opóźnienia odlotów.", "Możliwe poważne utrudnienia przy starcie.", "Pogoda może uniemożliwić start."]
      : operation === "arrival"
        ? ["Weather should not disrupt landings.", "Arrivals may be delayed.", "Major disruption to landings is possible.", "Weather may prevent landings."]
        : ["Weather should not disrupt take-offs.", "Departures may be delayed.", "Major disruption to take-offs is possible.", "Weather may prevent take-offs."]
    :
    locale === "pl"
      ? [
          "Pogoda nie powinna utrudnić lotu.",
          "Możliwe opóźnienia.",
          "Możliwe poważne utrudnienia.",
          "Pogoda może uniemożliwić lot.",
        ]
      : [
          "Weather should not disrupt your flight.",
          "Delays are possible.",
          "Major disruption is possible.",
          "Weather may prevent flights.",
        ];
  return { level, message: messages[level - 1] };
}

// A weather outlook is not the operational status of an individual flight.
// A worse alternative must not leave the headline reassuringly green.
export function flightOutlook(
  period: Period | null | undefined,
  operation: Operation,
  locale: Locale,
) {
  const base = period
    ? qualifyForecastAssessment(
        period[operation],
        period.conditions,
        operation,
        period.source,
      ).level
    : null;
  const worse = period ? possibleWorsening(period, operation) : undefined;
  if (base === null || (base === 1 && worse === null))
    return {
      level: null,
      message:
        locale === "pl"
          ? "Za mało danych do oceny."
          : "Not enough forecast data.",
    };
  return assessmentOutlook(
    { level: typeof worse === "number" ? worse : base },
    locale,
    operation,
  );
}

// Level 1 without a cloud ceiling: the area model shows at least 1,500 m of
// visibility and no hazard. Say so in green, but keep the level unknown, so
// alerts and scoring never treat it as a full assessment.
export interface PassengerOutlook {
  /** The worst level in the forecast. It drives the timeline. */
  level: Level | null;
  message: string;
  /** The level the headline speaks about, if it is milder than `level`. */
  headline?: Level;
  /** The probability (%) of something worse than the headline. */
  chance?: number;
  tone?: "visibility" | "chance";
  /** The headline quotes an IMGW warning instead of promising good weather. */
  warning?: boolean;
}

// A 30–40% chance (PROB) is described below the headline, not in it, and a
// short spell (TEMPO) delays flights rather than stopping them.
function likelyHeadline(
  period: Period | null | undefined,
  operation: Operation,
  locale: Locale,
  outlook: { level: Level | null; message: string },
): PassengerOutlook {
  const base = period?.[operation].level;
  if (!period || base == null || outlook.level === null) return outlook;
  const likely = Math.max(
    base,
    ...period.scenarios
      .filter((s) => s.probability === null)
      .map((s) => {
        const level = s[operation].level ?? 0;
        return s.kind === "TEMPO" ? Math.min(level, 3) : level;
      }),
  ) as Level;
  if (likely >= outlook.level) return outlook;
  const chance = Math.max(
    0,
    ...period.scenarios
      .filter((s) => (s[operation].level ?? 0) > likely)
      .map((s) => s.probability ?? 0),
  );
  return {
    level: outlook.level,
    headline: likely,
    message:
      likely === 1
        ? locale === "pl"
          ? operation === "arrival" ? "Pogoda raczej nie utrudni lądowania." : "Pogoda raczej nie utrudni startu."
          : operation === "arrival" ? "Weather is unlikely to disrupt landings." : "Weather is unlikely to disrupt take-offs."
        : assessmentOutlook({ level: likely }, locale, operation).message,
    ...(chance ? { chance } : {}),
    ...(chance && likely === 1 ? { tone: "chance" as const } : {}),
  };
}

export function passengerOutlook(
  period: Period | null | undefined,
  operation: Operation,
  locale: Locale,
): PassengerOutlook {
  const outlook = flightOutlook(period, operation, locale);
  const unknownCeiling = period?.source === "model" && operation === "arrival" &&
    period.arrival.level === null && period.arrival.reasons.includes("missingCeiling");
  if (outlook.level !== null && !unknownCeiling)
    return likelyHeadline(period, operation, locale, outlook);
  const visibility = period?.conditions.visibility;
  if (
    period?.source === "model" && operation === "arrival" &&
    period.conditions.ceiling === null && !period.conditions.cavok &&
    // The service has already turned an unknown ceiling into "missingCeiling".
    (period.arrival.level === 1 ||
      (period.arrival.level === null &&
        period.arrival.reasons.includes("missingCeiling"))) &&
    visibility != null && Number.isFinite(visibility)
  ) {
    // The DWD forecast gives the chance of fog. Below 50% it stays under the
    // headline, exactly like a 30–40% chance in the airport forecast.
    const worst = period.scenarios
      .filter((s) => s.probability !== null && (s.arrival.level ?? 0) > 1)
      .sort((a, b) => b.arrival.level! - a.arrival.level!)[0];
    if (worst)
      return {
        level: worst.arrival.level,
        headline: 1,
        message: locale === "pl"
          ? "Pogoda raczej nie utrudni lądowania."
          : "Weather is unlikely to disrupt landings.",
        chance: worst.probability!,
        tone: "chance",
      };
    if (period.scenarios.every((s) => s.arrival.level === 1)) return {
      level: null,
      message:
        locale === "pl"
          ? "Na razie nie widać utrudnień"
          : "No sign of disruption so far",
      tone: "visibility",
    };
  }
  if (visibility != null && Number.isFinite(visibility))
    return {
      level: null,
      message: `${locale === "pl" ? "Widzialność" : "Visibility"}: ${visibilityText(visibility, locale)}`,
    };
  return {
    level: null,
    message: locale === "pl" ? "Prognoza niedostępna" : "Forecast unavailable",
  };
}

export function windDescription(wind: Conditions["wind"], locale: Locale) {
  if (!wind) return locale === "pl" ? "Nie podano" : "Not reported";
  if (wind.speed === 0 && !wind.gust)
    return locale === "pl" ? "Bezwietrznie" : "Calm";
  if (wind.variable || wind.direction === null || wind.from !== undefined)
    return locale === "pl" ? "Zmienny kierunek" : "Changing direction";
  const names =
    locale === "pl"
      ? [
          "Z północy",
          "Z północnego wschodu",
          "Ze wschodu",
          "Z południowego wschodu",
          "Z południa",
          "Z południowego zachodu",
          "Z zachodu",
          "Z północnego zachodu",
        ]
      : [
          "From the north",
          "From the northeast",
          "From the east",
          "From the southeast",
          "From the south",
          "From the southwest",
          "From the west",
          "From the northwest",
        ];
  return names[Math.round(wind.direction / 45) % 8];
}
export function windSpeed(knots: number) {
  return `${Math.round(knots * 1.852)} km/h`;
}
export function scenarioDescription(
  s: Pick<Scenario, "kind" | "probability">,
  locale: Locale,
  compact = false,
) {
  if (s.probability !== null)
    return locale === "pl"
      ? `${s.probability}% szans na ${s.kind.includes("TEMPO") ? "okresowe zmiany pogody" : "te warunki"}`
      : `${s.probability}% chance of these conditions${s.kind.includes("TEMPO") ? " at times" : ""}`;
  if (s.kind === "BECMG")
    return compact
      ? locale === "pl"
        ? "Możliwa zmiana"
        : "Conditions may change"
      : locale === "pl"
        ? "Stopniowa zmiana"
        : "Gradual change";
  if (compact)
    return locale === "pl" ? "Okresowo możliwe" : "Possible at times";
  return locale === "pl"
    ? "Okresowe zmiany pogody"
    : "Temporary changes in weather";
}
export function runwayVisibility(r: Rvr, locale: Locale) {
  const bound = (q: Rvr["minQualifier"]) =>
    q === "M"
      ? locale === "pl"
        ? "poniżej "
        : "below "
      : q === "P"
        ? locale === "pl"
          ? "ponad "
          : "above "
        : "";
  return `${bound(r.minQualifier)}${r.min}${r.max === null ? "" : ` – ${bound(r.maxQualifier)}${r.max}`} m`;
}
export function runwayTrend(trend: string | null, locale: Locale) {
  const labels: Record<string, string> =
    locale === "pl"
      ? { U: "Poprawia się", D: "Pogarsza się", N: "Bez zmian" }
      : { U: "Improving", D: "Worsening", N: "Unchanged" };
  return trend ? (labels[trend] ?? "") : "";
}

export function weatherSymbol(c: Conditions) {
  if (c.weather.some((w) => w.includes("TS")))
    return { icon: "storm", key: "storm" } as const;
  if (c.weather.some((w) => /FZ(RA|DZ|UP)/.test(w)))
    return { icon: "rain", key: "ice" } as const;
  if (c.weather.some((w) => /SN|SG|PL|GS/.test(w)))
    return { icon: "snow", key: "snow" } as const;
  // Poor visibility alone does not establish fog; keep that distinction in labels.
  if (c.weather.some((w) => w.includes("FG")))
    return { icon: "fog", key: "fog" } as const;
  if (c.weather.includes("BR")) return { icon: "fog", key: "mist" } as const;
  if (c.weather.some((w) => /RA|DZ/.test(w)))
    return { icon: "rain", key: "rain" } as const;
  if (c.visibility !== null && c.visibility < 1500)
    return { icon: "visibility", key: "limited" } as const;
  if (c.ceiling !== null && c.ceiling < 1000)
    return { icon: "cloud", key: "lowCloud" } as const;
  if (c.wind && Math.max(c.wind.speed, c.wind.gust ?? 0) >= 25)
    return { icon: "wind", key: "wind" } as const;
  if (c.ceiling !== null) return { icon: "cloud", key: "cloudy" } as const;
  if (c.cavok) return { icon: "cloud", key: "clear" } as const;
  if (c.visibility !== null && c.visibility >= 9999)
    return { icon: "visibility-good", key: "goodVisibility" } as const;
  return { icon: "info", key: "unspecified" } as const;
}
