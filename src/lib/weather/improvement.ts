import type { Operation, Period, Snapshot } from "./model";
import { possibleWorsening } from "./timeline";

function isRecoveryPeriod(period: Period, operation: Operation) {
  const level = period[operation].level;
  return (
    period.source === "TAF" &&
    level !== null &&
    level < 3 &&
    period.scenarios.every((scenario) => {
      const alternative = scenario[operation].level;
      return alternative !== null && alternative < 3;
    })
  );
}

// A recovery needs two continuous airport-forecast hours after the chosen flight.
export function improvement(
  snapshot: Snapshot,
  operation: Operation,
  selected: string | null,
): string | null {
  if (!selected) return null;
  const selectedAt = Date.parse(selected);
  if (!Number.isFinite(selectedAt)) return null;

  const periods = [...snapshot.forecast].sort(
    (a, b) => Date.parse(a.start) - Date.parse(b.start),
  );
  const selectedPeriod = periods.find(
    (period) =>
      Date.parse(period.start) <= selectedAt &&
      selectedAt < Date.parse(period.end),
  );
  if (!selectedPeriod || selectedPeriod[operation].level === null) return null;

  const possible = possibleWorsening(selectedPeriod, operation);
  const level =
    typeof possible === "number" ? possible : selectedPeriod[operation].level;
  if (level === null || level < 3) return null;

  let recovery: { at: string; start: number; end: number } | null = null;
  for (const period of periods) {
    const start = Date.parse(period.start);
    const end = Date.parse(period.end);
    if (
      !Number.isFinite(start) ||
      !Number.isFinite(end) ||
      end <= start ||
      start <= selectedAt ||
      !isRecoveryPeriod(period, operation)
    ) {
      recovery = null;
      continue;
    }

    if (!recovery || start !== recovery.end)
      recovery = { at: period.start, start, end };
    else recovery.end = end;

    if (recovery.end - recovery.start >= 2 * 3600000) return recovery.at;
  }
  return null;
}
