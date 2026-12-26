import type { Locale, Operation, Period, Scenario } from "@/lib/weather/model";
import { reasons } from "@/lib/weather/copy";
import { selectScenario } from "@/lib/weather/scenario-summary";
import { Icon } from "./Icon";
import { WeatherDetails } from "./WeatherDetails";

const visibilityReasons = new Set([
  "veryLowVisibility",
  "lowVisibility",
  "reducedVisibility",
]);
const ceilingReasons = new Set([
  "veryLowCeiling",
  "lowCeiling",
  "reducedCeiling",
]);
const numericReasons = new Set([
  ...visibilityReasons,
  ...ceilingReasons,
  "lowRvr",
  "rvrBound",
  "missing",
]);

function scenarioLabel(scenario: Scenario, locale: Locale) {
  const label =
    scenario.kind === "BECMG"
      ? locale === "pl"
        ? "Możliwa zmiana"
        : "Conditions may change"
      : scenario.kind.includes("TEMPO")
        ? locale === "pl"
          ? "Okresowe pogorszenie"
          : "Temporary deterioration"
        : locale === "pl"
          ? "Możliwe pogorszenie"
          : "Possible deterioration";
  return scenario.probability === null
    ? label
    : `${label} · ${new Intl.NumberFormat(locale).format(scenario.probability)}% ${locale === "pl" ? "szans" : "chance"}`;
}

export function ScenarioSummary({
  period,
  operation,
  locale,
}: {
  period: Period;
  operation: Operation;
  locale: Locale;
}) {
  const { primary, others } = selectScenario(period, operation);
  const baseReasons = period[operation].reasons;
  const primaryReasons = primary?.[operation].reasons ?? [];
  const primaryHazards = primaryReasons.filter((reason) => {
    if (baseReasons.includes(reason) || reason === "missing") return false;
    if (visibilityReasons.has(reason))
      return primary?.conditions.visibility === null;
    if (ceilingReasons.has(reason)) return primary?.conditions.ceiling === null;
    if (reason === "lowRvr") return !primary?.conditions.rvr.length;
    return true;
  });
  const threshold = primary?.[operation].level ?? period[operation].level;
  const otherHazards = others.flatMap((scenario) => {
    const assessment = scenario[operation];
    if (
      threshold === null ||
      assessment.level === null ||
      assessment.level < threshold
    )
      return [];
    const codes = assessment.reasons.filter(
      (reason) =>
        !numericReasons.has(reason) &&
        !baseReasons.includes(reason) &&
        !primaryReasons.includes(reason),
    );
    return codes.length ? [{ scenario, codes }] : [];
  });
  const hasUnknown = others.some(
    (scenario) => scenario[operation].level === null,
  );
  const reasonText = (code: string) =>
    reasons[locale][code] ??
    (locale === "pl"
      ? "Inne utrudnienie pogodowe"
      : "Other weather disruption");

  if (!primary && !otherHazards.length && !hasUnknown) return null;
  return (
    <div className="scenario-summary">
      {primary && (
        <div className="scenario-summary-primary">
          <p className="scenario-summary-title">
            <Icon name={primary.kind === "BECMG" ? "change" : "temporary"} />
            <strong>{scenarioLabel(primary, locale)}</strong>
          </p>
          <WeatherDetails
            conditions={primary.conditions}
            comparedTo={period.conditions}
            locale={locale}
            inline
            labelsVisible
            shortLabels
          />
          {primaryHazards.length > 0 && (
            <p className="scenario-note scenario-summary-reasons">
              {primaryHazards.map(reasonText).join(" · ")}
            </p>
          )}
        </div>
      )}
      {otherHazards.map(({ scenario, codes }, index) => (
        <p className="scenario-note scenario-summary-other-risks" key={index}>
          {locale === "pl" ? "Inny wariant" : "Another scenario"} ·{" "}
          {scenarioLabel(scenario, locale)}: {codes.map(reasonText).join(" · ")}
        </p>
      ))}
      {hasUnknown && (
        <p className="scenario-note scenario-summary-unknown">
          {locale === "pl"
            ? "Część możliwych zmian bez oceny."
            : "Some possible changes cannot be assessed."}
        </p>
      )}
    </div>
  );
}
