import { TripLink } from "@/components/site/TripLink";
import { guidePath } from "@/lib/guide-paths";
import { weatherAdvice } from "@/lib/weather/advice";
import type {
  Conditions,
  Level,
  Locale,
  Operation,
  Period,
  Snapshot,
} from "@/lib/weather/model";
import { Icon } from "./Icon";

export function WeatherAdvice({
  snapshot,
  operation,
  selected,
  now,
  locale,
  period,
  level,
  currentConditions,
}: {
  snapshot: Snapshot;
  operation: Operation;
  selected: string | null;
  now: number;
  locale: Locale;
  period: Period | null;
  level: Level | null;
  currentConditions?: Conditions | null;
}) {
  if ((!period && !currentConditions) || level === null || level < 2)
    return null;
  const advice = weatherAdvice(snapshot, operation, selected, now);
  const guide =
    advice?.timing === "selected"
      ? advice.guide
      : [
            ...(period
              ? [
                  period.conditions,
                  ...period.scenarios.map((s) => s.conditions),
                ]
              : []),
            ...(currentConditions ? [currentConditions] : []),
          ].some((c) => c.weather.some((code) => /FG|BR/.test(code)))
        ? "fog"
        : "delay";

  const linkLabel =
    guide === "fog"
      ? locale === "pl"
        ? "Co sprawdzić przed lotem we mgle?"
        : "Flying in fog: what should I check?"
      : locale === "pl"
        ? "Co zrobić, jeśli lot się opóźni?"
        : "What if my flight is delayed?";

  return (
    <TripLink
      className="weather-advice-link"
      href={guidePath(locale, guide)}
      aria-label={linkLabel}
    >
      {locale === "pl" ? "Co zrobić?" : "What can I do?"}
      <Icon name="right" />
    </TripLink>
  );
}
