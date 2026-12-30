import type { Observation, Period } from "./model";
import { verificationIndex } from "./verification";
export function visibilityProbability(
  period: Period,
  threshold = 1000,
): number | null {
  if (
    period.conditions.visibility === null ||
    period.scenarios.some((s) => s.conditions.visibility === null)
  )
    return null;
  const base = period.conditions.visibility < threshold;
  const changes = period.scenarios.filter(
    (s) => s.conditions.visibility! < threshold !== base,
  );
  if (!changes.length) return base ? 1 : 0;
  // Joint dependence between several PROB scenarios is unknown.
  if (changes.length !== 1 || changes[0].probability === null) return null;
  const p = changes[0].probability / 100;
  return base ? 1 - p : p;
}
export interface Prediction {
  id: string;
  recordedAt: string;
  target: string;
  source: string;
  arrival: number | null;
  departure: number | null;
  visibilityProbability: number | null;
  tafIssueAt?: string | null;
  tafRaw?: string | null;
}
export interface Quality {
  matched: number;
  scored: number;
  brier: number | null;
  hits: number;
  misses: number;
  falseAlarms: number;
  correctNegatives: number;
  byLevel: { level: number; count: number; lowVisibility: number }[];
  /** First and last compared hour. */
  since: string | null;
  last: string | null;
  /** Hours with low visibility or a warning, joined when they follow each other. Newest first. */
  episodes: Episode[];
}
export interface Episode {
  from: string;
  to: string;
  hits: number;
  misses: number;
  falseAlarms: number;
  /** Lowest measured visibility in metres. */
  lowest: number;
}
/** Hours further apart than this are separate events. */
const episodeGap = 2 * 3600_000;
const maxEpisodes = 6;
function joinHours(hours: { at: number; kind: "hits" | "misses" | "falseAlarms"; visibility: number }[]): Episode[] {
  const episodes: Episode[] = [];
  for (const { at, kind, visibility } of [...hours].sort((a, b) => a.at - b.at)) {
    let last = episodes.at(-1);
    if (!last || at - Date.parse(last.to) > episodeGap) {
      last = { from: new Date(at).toISOString(), to: "", hits: 0, misses: 0, falseAlarms: 0, lowest: visibility };
      episodes.push(last);
    }
    last.to = new Date(at).toISOString();
    last[kind]++;
    last.lowest = Math.min(last.lowest, visibility);
  }
  return episodes.reverse().slice(0, maxEpisodes);
}
export function evaluate(
  predictions: Prediction[],
  observations: Observation[],
  now = Date.now(),
): Quality {
  const q: Quality = {
    matched: 0,
    scored: 0,
    brier: null,
    hits: 0,
    misses: 0,
    falseAlarms: 0,
    correctNegatives: 0,
    byLevel: [],
    since: null,
    last: null,
    episodes: [],
  };
  const events: Parameters<typeof joinHours>[0] = [];
  let squared = 0;
  const verify = verificationIndex(observations, now);
  for (const p of predictions) {
    const target = Date.parse(p.target);
    const recorded = Date.parse(p.recordedAt);
    if (
      !Number.isFinite(target) ||
      !Number.isFinite(recorded) ||
      target > now - 20 * 60000 ||
      target - recorded < 90 * 60000
    )
      continue;
    const observed = verify(target);
    if (!observed) continue;
    const outcome = observed.conditions.visibility! < 1000 ? 1 : 0;
    q.matched++;
    if (!q.since || target < Date.parse(q.since)) q.since = new Date(target).toISOString();
    if (!q.last || target > Date.parse(q.last)) q.last = new Date(target).toISOString();
    if (p.arrival !== null) {
      let row = q.byLevel.find((r) => r.level === p.arrival);
      if (!row) {
        row = { level: p.arrival, count: 0, lowVisibility: 0 };
        q.byLevel.push(row);
      }
      row.count++;
      row.lowVisibility += outcome;
    }
    if (
      p.visibilityProbability === null ||
      !Number.isFinite(p.visibilityProbability) ||
      p.visibilityProbability < 0 ||
      p.visibilityProbability > 1
    )
      continue;
    const predicted = p.visibilityProbability >= 0.5;
    squared += (p.visibilityProbability - outcome) ** 2;
    q.scored++;
    if (outcome || predicted)
      events.push({ at: target, kind: !outcome ? "falseAlarms" : predicted ? "hits" : "misses", visibility: observed.conditions.visibility! });
    if (outcome) {
      if (predicted) q.hits++;
      else q.misses++;
    } else {
      if (predicted) q.falseAlarms++;
      else q.correctNegatives++;
    }
  }
  q.brier = q.scored ? squared / q.scored : null;
  q.episodes = joinHours(events);
  q.byLevel.sort((a, b) => a.level - b.level);
  return q;
}
