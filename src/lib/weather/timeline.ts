import type { Level, Operation, Period } from "./model";

// Hour cells keep UTC instants across daylight-saving changes. A partial first
// hour remains visible, and a missing forecast stays missing in the readings.
export function timelineReadings(periods: Period[]) {
  if (!periods.length) return [];
  const start = Math.min(...periods.map((p) => Date.parse(p.start)));
  const end = Math.max(...periods.map((p) => Date.parse(p.end)));
  const ticks = [start];
  for (
    let at = (Math.floor(start / 3600000) + 1) * 3600000;
    at < end;
    at += 3600000
  )
    ticks.push(at);
  return ticks.map((at, i) => ({
    at,
    until: ticks[i + 1] ?? end,
    period:
      periods.find(
        (p) => Date.parse(p.start) <= at && at < Date.parse(p.end),
      ) ?? null,
  }));
}

// undefined means there is no worse scenario; null means a scenario lacks data.
export function possibleWorsening(
  period: Period,
  operation: Operation,
): Level | null | undefined {
  const base = period[operation].level;
  const known = period.scenarios
    .map((s) => s[operation].level)
    .filter(
      (level): level is Level =>
        level !== null && (base === null || level > base),
    );
  if (known.length) return Math.max(...known) as Level;
  return period.scenarios.some((s) => s[operation].level === null)
    ? null
    : undefined;
}

export function timelineSegments(
  periods: Period[],
): { start: string; end: string; period: Period | null }[] {
  const result: { start: string; end: string; period: Period | null }[] = [];
  for (const period of [...periods].sort(
    (a, b) => Date.parse(a.start) - Date.parse(b.start),
  )) {
    const previous = result[result.length - 1];
    if (previous && Date.parse(period.start) > Date.parse(previous.end))
      result.push({ start: previous.end, end: period.start, period: null });
    result.push({ start: period.start, end: period.end, period });
  }
  return result;
}
