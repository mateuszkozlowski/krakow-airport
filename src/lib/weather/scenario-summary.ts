import type { Operation, Period, Scenario } from "./model";

export function selectScenario(
  period: Period,
  operation: Operation,
): { primary: Scenario | null; others: Scenario[] } {
  const base = period[operation];
  let primaryIndex = -1;
  let highest = base.level;

  // An unknown prevailing assessment does not establish a safe baseline.
  if (highest !== null) {
    for (let i = 0; i < period.scenarios.length; i++) {
      const level = period.scenarios[i][operation].level;
      if (level !== null && level > highest) {
        primaryIndex = i;
        highest = level;
      }
    }
    if (primaryIndex === -1) {
      primaryIndex = period.scenarios.findIndex(
        (scenario) =>
          scenario[operation].level === base.level &&
          scenario[operation].reasons.some(
            (reason) => !base.reasons.includes(reason),
          ),
      );
    }
  }

  return {
    primary: primaryIndex === -1 ? null : period.scenarios[primaryIndex],
    others: period.scenarios.filter((_, index) => index !== primaryIndex),
  };
}
