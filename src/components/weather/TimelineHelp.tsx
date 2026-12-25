import { TripLink } from "@/components/site/TripLink";
import { slugs, text } from "@/lib/weather/copy";
import type { Locale } from "@/lib/weather/model";
import { Icon } from "./Icon";
import { Popover } from "./Popover";

export function TimelineHelp({ locale }: { locale: Locale }) {
  const t = text[locale];
  const explanation =
    locale === "pl"
      ? [
          "Pełny pas to prognoza podstawowa. Jaśniejszy obszar z przerywanym obrysem pokazuje możliwe pogorszenie, uwzględnione w komunikacie nad osią.",
          "Oko i wartości w metrach lub kilometrach oznaczają widzialność.",
          "Szary wzór oznacza brak danych lub oceny.",
          "Strzałki klawiatury zmieniają przedział, Enter wybiera godzinę.",
        ]
      : [
          "The solid band is the prevailing forecast. The lighter area with a dashed edge shows possible worsening, included in the headline assessment.",
          "The eye and values in metres or kilometres show visibility.",
          "A grey pattern means missing data or assessment.",
          "Arrow keys move between intervals; Enter selects a time.",
        ];
  return (
    <div className="timeline-help">
      <h2 id="timeline-title">{t.timeline}</h2>
      <Popover
        className="timeline-help-action"
        contentClassName="timeline-help-content"
        trigger={<Icon name="info" />}
        label={
          locale === "pl"
            ? "Pogoda godzina po godzinie: objaśnienia"
            : "Weather hour by hour: explanation"
        }
        title={t.timeline}
        locale={locale}
      >
        <ul>
          {explanation.map((note) => (
            <li key={note}>{note}</li>
          ))}
        </ul>
        <p>
          {locale === "pl"
            ? "Wysokość pasa nie oznacza procentowej szansy odwołania lotu."
            : "Band height is not the percentage chance of a flight cancellation."}
        </p>
        <TripLink href={`/${locale}/${slugs[locale].methodology}`}>
          {locale === "pl"
            ? "Jak oceniamy pogodę"
            : "How we assess the weather"}
        </TripLink>
      </Popover>
    </div>
  );
}
