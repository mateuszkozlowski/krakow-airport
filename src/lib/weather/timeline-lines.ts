import type { Level, Operation, Period } from "./model";
import { possibleWorsening, timelineSegments } from "./timeline";

export type RiskVertex = { at: number; level: Level };
export type RiskStroke = { start: number; end: number; level: Level };
export type RiskLine = {
  points: RiskVertex[];
  strokes: RiskStroke[];
  floor?: RiskVertex[];
};

// These are drawing envelopes only. Source periods and scenario probabilities
// remain separate for selection, labels and the assessment.
export function timelineRiskLines(periods: Period[], operation: Operation) {
  const base: RiskLine[] = [];
  const possible: RiskLine[] = [];
  let primary: RiskLine | null = null;
  let alternative: RiskLine | null = null;
  let lastBase: Level | null = null;

  function closeAlternative() {
    if (alternative && lastBase !== null) {
      const end = alternative.points[alternative.points.length - 1].at;
      alternative.points.push({ at: end, level: lastBase });
    }
    alternative = null;
    lastBase = null;
  }

  for (const segment of timelineSegments(periods)) {
    const start = Date.parse(segment.start);
    const end = Date.parse(segment.end);
    const period = segment.period;
    if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) {
      primary = null;
      closeAlternative();
      continue;
    }

    const level = period?.[operation].level ?? null;
    if (level === null) primary = null;
    else {
      if (!primary || primary.points[primary.points.length - 1].at !== start) {
        primary = { points: [{ at: start, level }], strokes: [] };
        base.push(primary);
      } else if (primary.points[primary.points.length - 1].level !== level) {
        primary.points.push({ at: start, level });
      }
      primary.points.push({ at: end, level });
      primary.strokes.push({ start, end, level });
    }

    const worse = period ? possibleWorsening(period, operation) : undefined;
    if (typeof worse !== "number") {
      closeAlternative();
      continue;
    }
    if (
      !alternative ||
      alternative.points[alternative.points.length - 1].at !== start
    ) {
      closeAlternative();
      alternative = {
        points: [
          ...(level === null ? [] : [{ at: start, level }]),
          { at: start, level: worse },
        ],
        strokes: [],
        floor: level === null ? undefined : [{ at: start, level }],
      };
      possible.push(alternative);
    } else if (
      alternative.points[alternative.points.length - 1].level !== worse
    ) {
      alternative.points.push({ at: start, level: worse });
    }
    alternative.points.push({ at: end, level: worse });
    if (level === null) alternative.floor = undefined;
    else if (alternative.floor) {
      const previous = alternative.floor[alternative.floor.length - 1];
      if (previous.at !== start || previous.level !== level)
        alternative.floor.push({ at: start, level });
      alternative.floor.push({ at: end, level });
    }
    alternative.strokes.push({ start, end, level: worse });
    lastBase = level;
  }
  closeAlternative();
  return { base, possible };
}
