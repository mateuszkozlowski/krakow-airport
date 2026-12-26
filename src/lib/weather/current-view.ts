import type {
  Assessment,
  Conditions,
  Level,
  Locale,
  Operation,
  Snapshot,
} from "./model";
import { assessmentOutlook, visibilityText } from "./presentation";

export type CurrentView = {
  assessment: Assessment;
  level: Level | null;
  message: string;
  conditions: Conditions | null;
  observedAt: string | null;
  fresh: boolean;
  state: "fresh" | "stale" | "missing";
};

export function currentView(
  snapshot: Pick<Snapshot, "observed" | "sources" | "current">,
  operation: Operation,
  locale: Locale,
  now: number,
): CurrentView {
  const observed = snapshot.observed;
  const source = snapshot.sources.metar;
  const reportedAt = Date.parse(observed?.at ?? "");
  const fetchedAt = Date.parse(source.fetchedAt ?? "");
  const fresh =
    source.state === "fresh" &&
    observed !== null &&
    Number.isFinite(now) &&
    Number.isFinite(reportedAt) &&
    reportedAt <= now &&
    now - reportedAt <= 90 * 60000 &&
    Number.isFinite(fetchedAt) &&
    fetchedAt <= now &&
    now - fetchedAt <= 10 * 60000;
  const observedAt = Number.isFinite(reportedAt) ? observed!.at : null;
  const state = fresh
    ? "fresh"
    : observedAt === null ||
        source.state === "missing" ||
        source.state === "disabled"
      ? "missing"
      : "stale";
  const assessment: Assessment = fresh
    ? snapshot.current[operation]
    : {
        level: null,
        reasons: ["missing"],
        crosswind: null,
        basis: "missing",
      };
  const outlook = assessmentOutlook(assessment, locale);
  const message = fresh
    ? outlook.level === null && observed?.conditions.visibility != null
      ? `${locale === "pl" ? "Widzialność" : "Visibility"}: ${visibilityText(observed.conditions.visibility, locale)}`
      : outlook.level === 1
      ? locale === "pl"
        ? "Dobre warunki do lotu."
        : "Good flying conditions."
      : outlook.message
    : state === "stale"
      ? locale === "pl"
        ? "Pomiar nieaktualny"
        : "Outdated weather report"
      : locale === "pl"
        ? "Brak bieżącego pomiaru"
        : "No current weather report";
  return {
    assessment,
    level: outlook.level,
    message,
    conditions: fresh ? observed!.conditions : null,
    observedAt,
    fresh,
    state,
  };
}
