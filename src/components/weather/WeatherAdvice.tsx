import { TripLink } from "@/components/site/TripLink";
import { guidePath } from "@/lib/guide-paths";
import { weatherAdvice } from "@/lib/weather/advice";
import type { Locale, Operation, Snapshot } from "@/lib/weather/model";
import { formatTime } from "@/lib/weather/time";
import { Icon } from "./Icon";

export function WeatherAdvice({
  snapshot,
  operation,
  selected,
  now,
  locale,
}: {
  snapshot: Snapshot;
  operation: Operation;
  selected: string | null;
  now: number;
  locale: Locale;
}) {
  const advice = weatherAdvice(snapshot, operation, selected, now);
  if (!advice) return null;

  const context =
    advice.timing === "current"
      ? locale === "pl"
        ? "Trudne warunki teraz."
        : "Difficult weather now."
      : advice.timing === "upcoming"
        ? Date.parse(advice.at) <= now
          ? locale === "pl"
            ? "Prognoza wskazuje trudne warunki."
            : "Difficult weather in the forecast."
          : locale === "pl"
            ? `Możliwe utrudnienia od ${formatTime(advice.at, locale, true)}.`
            : `Disruption possible from ${formatTime(advice.at, locale, true)}.`
        : locale === "pl"
          ? `Możliwe utrudnienia o ${formatTime(advice.at, locale, true)}.`
          : `Disruption possible at ${formatTime(advice.at, locale, true)}.`;

  const linkLabel =
    advice.guide === "fog"
      ? locale === "pl"
        ? "Co sprawdzić przed lotem we mgle?"
        : "Flying in fog: what should I check?"
      : locale === "pl"
        ? "Co zrobić, jeśli lot się opóźni?"
        : "What if my flight is delayed?";

  return (
    <aside
      className="weather-advice"
      data-timing={advice.timing}
      role="status"
      aria-label={locale === "pl" ? "Przed podróżą" : "Before you travel"}
    >
      <Icon name="warning" />
      <div>
        <p>{context}</p>
        <TripLink href={guidePath(locale, advice.guide)} aria-label={linkLabel}>
          {locale === "pl" ? "Co zrobić?" : "What can I do?"}
          <Icon name="right" />
        </TripLink>
      </div>
    </aside>
  );
}
