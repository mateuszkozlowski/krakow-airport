"use client";
import { useEffect, useState } from "react";
import type {
  Assessment,
  Conditions,
  Locale,
  Operation,
  Period,
  Snapshot,
} from "@/lib/weather/model";
import { text, reasons, slugs } from "@/lib/weather/copy";
import { formatTime, localInput, warsawToUtc } from "@/lib/weather/time";
import { WeatherDetails as Details } from "./WeatherDetails";
import { Icon } from "./Icon";
import { flightOutlook, scenarioDescription } from "@/lib/weather/presentation";
import { Timeline } from "./Timeline";
import { Popover } from "./Popover";
import { CurrentWeather } from "./CurrentWeather";
import { TripLink } from "@/components/site/TripLink";
import { currentAtmosphere } from "@/lib/weather/atmosphere";
import { improvement } from "@/lib/weather/improvement";
import { WeatherAdvice } from "./WeatherAdvice";
import { hardestWindow, outlookReason } from "@/lib/weather/outlook";
import { shareForecastPeriod, displayForecast } from "@/lib/weather/forecast";
import { ScenarioSummary } from "./ScenarioSummary";
import { currentView } from "@/lib/weather/current-view";
import { selectScenario } from "@/lib/weather/scenario-summary";
import { Runway } from "./Runway";

function ReasonList({
  assessment,
  locale,
  codes = assessment.reasons,
  conditions,
}: {
  assessment: Assessment;
  locale: Locale;
  codes?: string[];
  conditions?: Conditions;
}) {
  const visibleCodes = codes.filter((code) => {
    if (code === "missingCeiling") return false;
    if (!conditions) return true;
    if (
      [
        "veryLowVisibility",
        "lowVisibility",
        "reducedVisibility",
        "lowRvr",
      ].includes(code)
    )
      return assessment.basis === "rvr"
        ? !conditions.rvr.length
        : conditions.visibility === null;
    if (["veryLowCeiling", "lowCeiling", "reducedCeiling"].includes(code))
      return conditions.ceiling === null || conditions.ceiling > 1000;
    return true;
  });
  return visibleCodes.length ? (
    <ul className="reasons">
      {visibleCodes.map((r) => (
        <li key={r}>
          {reasons[locale][r] ??
            (locale === "pl"
              ? "Inne utrudnienie pogodowe"
              : "Other weather disruption")}
        </li>
      ))}
    </ul>
  ) : null;
}
function Scenarios({
  period,
  operation,
  locale,
}: {
  period: Period;
  operation: Operation;
  locale: Locale;
}) {
  const alternatives = period.scenarios;
  return alternatives.length ? (
    <div className="scenarios scenarios-compact">
      {alternatives.map((s, i) => (
        <div key={i}>
          <p>
            <Icon name={s.kind === "BECMG" ? "change" : "temporary"} />
            <strong>{scenarioDescription(s, locale, true)}</strong>
          </p>
          <Details
            conditions={s.conditions}
            comparedTo={period.conditions}
            locale={locale}
            inline
            labelsVisible
          />
          <ReasonList
            assessment={s[operation]}
            locale={locale}
            conditions={s.conditions}
            codes={s[operation].reasons.filter(
              (reason) => !period[operation].reasons.includes(reason),
            )}
          />
        </div>
      ))}
    </div>
  ) : null;
}
export function Dashboard({
  initial,
  locale,
  initialTrip,
}: {
  initial: Snapshot;
  locale: Locale;
  initialTrip: { at: string | null; operation: Operation };
}) {
  const t = text[locale];
  const firstTime =
    initialTrip.at ??
    new Date(
      Math.ceil((Date.parse(initial.generatedAt) + 60000) / 3600000) * 3600000,
    ).toISOString();
  const [snapshot, setSnapshot] = useState(initial);
  const [now, setNow] = useState(() => Date.parse(initial.generatedAt));
  const [operation, setOperation] = useState<Operation>(initialTrip.operation);
  const [input, setInput] = useState(localInput(firstTime));
  const [selected, setSelected] = useState<string | null>(initialTrip.at);
  const [error, setError] = useState("");
  const [refreshError, setRefreshError] = useState("");
  const [loading, setLoading] = useState(false);
  async function refresh() {
    setLoading(true);
    try {
      const response = await fetch("/api/weather", {
        cache: "no-store",
        signal: AbortSignal.timeout(30000),
      });
      if (!response.ok) throw new Error();
      const data = await response.json();
      if (data.version !== 2) throw new Error();
      setSnapshot(data);
      setNow(Date.now());
      setRefreshError("");
    } catch {
      setRefreshError(t.failed);
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => {
    const tick = () => setNow(Date.now());
    const initialTick = window.setTimeout(tick, 0);
    const timer = window.setInterval(tick, 60000);
    document.addEventListener("visibilitychange", tick);
    return () => {
      window.clearTimeout(initialTick);
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", tick);
    };
  }, []);
  useEffect(() => {
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") void refresh();
    }, 5 * 60000);
    return () => window.clearInterval(timer);
    // A locale navigation remounts the dashboard.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [locale]);
  function check(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    try {
      const at = warsawToUtc(input);
      if (Date.parse(at) < Date.now()) {
        setError(t.pastTime);
        setSelected(null);
        return;
      }
      setSelected(at);
      setError("");
      e.currentTarget.closest<HTMLElement>("[popover]")?.hidePopover();
      requestAnimationFrame(() =>
        document.getElementById("flight-outlook")?.focus(),
      );
      const url = new URL(window.location.href);
      url.searchParams.set("at", at);
      url.searchParams.set("operation", operation);
      window.history.replaceState(null, "", url);
    } catch {
      setSelected(null);
      setError(t.invalidTime);
    }
  }
  function chooseOperation(op: Operation) {
    setOperation(op);
    const url = new URL(window.location.href);
    url.searchParams.set("operation", op);
    window.history.replaceState(null, "", url);
  }
  function returnToNow() {
    setSelected(null);
    setError("");
    const url = new URL(window.location.href);
    url.searchParams.delete("at");
    window.history.replaceState(null, "", url);
  }
  function chooseTimelineTime(at: string) {
    setSelected(at);
    setInput(localInput(at));
    setError("");
    const url = new URL(window.location.href);
    url.searchParams.set("at", at);
    url.searchParams.set("operation", operation);
    window.history.replaceState(null, "", url);
  }
  const rawSlot = selected
    ? snapshot.forecast.find(
        (p) =>
          Date.parse(p.start) <= Date.parse(selected) &&
          Date.parse(p.end) > Date.parse(selected),
      )
    : null;
  const slot =
    rawSlot &&
    selected &&
    shareForecastPeriod(snapshot, selected, now) === rawSlot
      ? rawSlot
      : null;
  const freshPeriods = snapshot.forecast.filter(
    (period) =>
      shareForecastPeriod(
        snapshot,
        new Date(Math.max(Date.parse(period.start), now)).toISOString(),
        now,
      ) === period,
  );
  const hardest = hardestWindow(freshPeriods, operation, now, 48);
  const outlookPeriod = slot;
  const current = currentView(snapshot, operation, locale, now);
  const visibleForecast = displayForecast(snapshot, now);
  const better = improvement(
    { ...snapshot, forecast: visibleForecast },
    operation,
    selected,
  );
  const outlook = selected
    ? flightOutlook(outlookPeriod, operation, locale)
    : current;
  const cause = outlookReason(outlookPeriod, operation, locale);
  const missingClouds =
    outlookPeriod?.source === "model" &&
    operation === "arrival" &&
    outlookPeriod.conditions.ceiling === null;
  const sourceNotice =
    selected && outlookPeriod?.source === "model"
      ? locale === "pl"
        ? "Model dla okolicy"
        : "Area model"
      : null;
  const currentCause = current.assessment.reasons.find(
    (code) => code !== "missing" && code !== "missingCeiling",
  );
  const causeText = [
    selected
      ? cause?.text
      : current.fresh && currentCause
        ? reasons[locale][currentCause]
        : null,
    sourceNotice,
    missingClouds
      ? locale === "pl"
        ? "brak wysokości chmur"
        : "cloud base unavailable"
      : null,
  ]
    .filter(Boolean)
    .join(" · ");
  function handleHardestClick(event: React.MouseEvent<HTMLButtonElement>) {
    if (!hardest) return;
    const clickedAt =
      event.timeStamp > 1e12
        ? event.timeStamp
        : performance.timeOrigin + event.timeStamp;
    chooseTimelineTime(
      new Date(
        Math.max(Math.max(now, clickedAt) + 1000, Date.parse(hardest.start)),
      ).toISOString(),
    );
  }
  return (
    <>
      <Timeline
        periods={visibleForecast}
        locale={locale}
        operation={operation}
        selected={selected}
        selectedLevel={selected ? outlook.level : undefined}
        onOperation={chooseOperation}
        onSelect={chooseTimelineTime}
        atmosphere={currentAtmosphere(snapshot, now)}
        summary={
          <div id="flight-outlook" className="flight-outlook" tabIndex={-1}>
            <div className="outlook-context">
              <h1>
                <span className="sr-only">
                  {locale === "pl" ? "Pogoda na lotnisku " : "Weather at "}
                </span>
                {t.title}
              </h1>
              <CurrentWeather
                snapshot={snapshot}
                locale={locale}
                now={now}
                onRefresh={refresh}
                loading={loading}
                onReturn={selected ? returnToNow : undefined}
              />
            </div>
            <div className="outlook-readout">
              <div className="outlook-message">
                <p
                  id="outlook-scope"
                  className={`outlook-scope ${selected ? "is-forecast" : "is-current"}`}
                >
                  <span>
                    {selected
                      ? locale === "pl"
                        ? "Prognoza"
                        : "Forecast"
                      : locale === "pl"
                        ? "Teraz"
                        : "Now"}
                  </span>
                  <time dateTime={selected ?? new Date(now).toISOString()}>
                    {formatTime(
                      selected ?? new Date(now).toISOString(),
                      locale,
                      Boolean(selected),
                    )}
                  </time>
                </p>
                <p
                  className={`flight-answer signal-${outlook.level ?? "unknown"}`}
                  aria-live="polite"
                >
                  <Icon
                    name={
                      outlook.level === 1
                        ? "check"
                        : outlook.level === null
                          ? "info"
                          : "warning"
                    }
                  />
                  <span className="flight-answer-copy">{outlook.message}</span>
                </p>
                <div className="outlook-support">
                  <p className="outlook-cause" title={causeText}>
                    {causeText}
                  </p>
                  <WeatherAdvice
                    snapshot={snapshot}
                    operation={operation}
                    selected={selected}
                    now={now}
                    locale={locale}
                    period={outlookPeriod ?? null}
                    level={outlook.level}
                    currentConditions={!selected ? current.conditions : null}
                  />
                </div>
              </div>
              <Runway
                conditions={
                  selected ? (slot?.conditions ?? null) : current.conditions
                }
                alternative={
                  slot ? selectScenario(slot, operation).primary : null
                }
                at={selected ?? new Date(now).toISOString()}
                locale={locale}
                scopeId="outlook-scope"
              />
            </div>
          </div>
        }
        notice={
          <>
            {hardest && hardest.level >= 3 && (
              <button className="hardest-window" onClick={handleHardestClick}>
                <span>
                  {locale === "pl" ? "Najtrudniej" : "Worst conditions"}{" "}
                  <strong>
                    {hardest.rightCensored
                      ? locale === "pl"
                        ? "od "
                        : "from "
                      : ""}
                    {formatTime(hardest.start, locale, true)}
                    {!hardest.rightCensored && (
                      <>
                        {" "}
                        –{" "}
                        {formatTime(
                          hardest.end,
                          locale,
                          localInput(hardest.start).slice(0, 10) !==
                            localInput(hardest.end).slice(0, 10),
                        )}
                      </>
                    )}
                  </strong>
                </span>
                <Icon name="right" />
              </button>
            )}
            {selected && !slot && snapshot.forecast.length > 0 ? (
              <div className="forecast-range-notice" role="status">
                <p>
                  {locale === "pl"
                    ? `Brak prognozy dla wybranej godziny. Na osi: ${formatTime(snapshot.forecast[0].start, locale, true)} – ${formatTime(snapshot.forecast[snapshot.forecast.length - 1].end, locale, true)}.`
                    : `No forecast for the selected time. Timeline: ${formatTime(snapshot.forecast[0].start, locale, true)} – ${formatTime(snapshot.forecast[snapshot.forecast.length - 1].end, locale, true)}.`}
                </p>
                <button
                  className="text-button"
                  onClick={() => {
                    const period = snapshot.forecast.find(
                      (p) => Date.parse(p.end) > Date.now() + 1000,
                    );
                    if (period)
                      chooseTimelineTime(
                        new Date(
                          Math.max(Date.parse(period.start), Date.now() + 1000),
                        ).toISOString(),
                      );
                    else void refresh();
                  }}
                >
                  {locale === "pl"
                    ? "Pokaż najbliższe godziny"
                    : "Show the available hours"}
                </button>
              </div>
            ) : null}
          </>
        }
        controls={
          <Popover
            className="planner flight-time-form"
            contentClassName="time-editor"
            locale={locale}
            title={t.planner}
            label={
              selected
                ? `${t.localTime}: ${formatTime(selected, locale, true)}`
                : t.planner
            }
            trigger={
              <>
                <Icon name="calendar" />
                {selected ? (
                  <span className="outlook-selection">
                    <time dateTime={selected ?? firstTime}>
                      <span>
                        {new Intl.DateTimeFormat(
                          locale === "pl" ? "pl-PL" : "en-GB",
                          {
                            timeZone: "Europe/Warsaw",
                            day: "numeric",
                            month: "short",
                          },
                        ).format(new Date(selected ?? firstTime))}
                      </span>
                      <strong>
                        {formatTime(selected ?? firstTime, locale)}
                      </strong>
                    </time>
                  </span>
                ) : (
                  <span className="time-choice-label">
                    {locale === "pl" ? "Godzina lotu" : "Flight time"}
                  </span>
                )}
              </>
            }
          >
            <span id="planner-hint" className="sr-only">
              {locale === "pl" ? "Czas w Krakowie" : "Kraków local time"}
            </span>
            {snapshot.forecast.length > 0 && (
              <p className="planner-range">
                {locale === "pl" ? "Dostępna prognoza:" : "Available forecast:"}{" "}
                {formatTime(snapshot.forecast[0].start, locale, true)} –{" "}
                {formatTime(
                  snapshot.forecast[snapshot.forecast.length - 1].end,
                  locale,
                  true,
                )}
              </p>
            )}
            <form action={`/${locale}`} method="get" onSubmit={check}>
              <input type="hidden" name="operation" value={operation} />
              <label>
                <span id="planner-title" className="sr-only">
                  {t.planner}
                </span>
                <input
                  type="datetime-local"
                  name="at"
                  aria-describedby="planner-hint"
                  aria-invalid={
                    error === t.invalidTime || error === t.pastTime || undefined
                  }
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  required
                />
              </label>
              <button className="button" aria-label={t.check} title={t.check}>
                <span className="planner-action-label">
                  {locale === "pl" ? "Sprawdź" : "Check"}
                </span>
                <Icon name="right" />
              </button>
            </form>
            {error && (
              <p role="status" className="notice">
                {error}
              </p>
            )}
          </Popover>
        }
      >
        {selected ? (
          <section
            id="trip-result"
            className="trip-result"
            aria-labelledby="trip-result-title"
            aria-live="polite"
            tabIndex={-1}
          >
            <div className="trip-heading">
              <h3 id="trip-result-title">
                <span className="selected-operation">
                  <Icon name={operation} />
                  {t[operation]}
                </span>
                <time dateTime={selected}>
                  <strong>{formatTime(selected, locale)}</strong>
                  <span className="selected-date">
                    {new Intl.DateTimeFormat(
                      locale === "pl" ? "pl-PL" : "en-GB",
                      {
                        timeZone: "Europe/Warsaw",
                        weekday: "short",
                        day: "numeric",
                        month: "short",
                      },
                    ).format(new Date(selected))}
                  </span>
                </time>
              </h3>
              {slot && (
                <Popover
                  className="selected-source"
                  contentClassName="selected-source-content"
                  locale={locale}
                  title={
                    locale === "pl"
                      ? "Dane dla tej godziny"
                      : "Data for this time"
                  }
                  label={
                    locale === "pl"
                      ? "Dane i objaśnienia wybranej godziny"
                      : "Data and explanation for the selected time"
                  }
                  trigger={<Icon name="info" />}
                >
                  <p>
                    <strong>{slot.source === "TAF" ? t.taf : t.model}</strong>
                  </p>
                  {slot.scenarios.length > 0 && (
                    <section className="forecast-variants">
                      <h3>
                        {locale === "pl"
                          ? "Warianty prognozy"
                          : "Forecast variants"}
                      </h3>
                      <Scenarios
                        period={slot}
                        operation={operation}
                        locale={locale}
                      />
                    </section>
                  )}
                  <ul className="metric-meanings">
                    <li>
                      <Icon name="visibility" />
                      <span>
                        {locale === "pl"
                          ? "Widzialność w poziomie, w metrach lub kilometrach."
                          : "Horizontal visibility, in metres or kilometres."}
                      </span>
                    </li>
                    <li>
                      <Icon name="cloud" />
                      <span>
                        {locale === "pl"
                          ? "Niskie chmury nad lotniskiem, w metrach."
                          : "Low cloud base above the airport, in metres."}
                      </span>
                    </li>
                    <li>
                      <Icon name="wind" />
                      <span>
                        {locale === "pl"
                          ? "Prędkość wiatru w kilometrach na godzinę."
                          : "Wind speed in kilometres per hour."}
                      </span>
                    </li>
                  </ul>
                  <p>
                    {locale === "pl"
                      ? "Godziny w czasie lokalnym Krakowa."
                      : "Times are local to Kraków."}
                  </p>
                  <p className="muted small">
                    {snapshot.observed
                      ? `${t.measurement}: ${formatTime(snapshot.observed.at, locale, true)} · ${t[snapshot.sources.metar.state]}`
                      : t.unavailable}
                  </p>
                  <TripLink href={`/${locale}/${slugs[locale].methodology}`}>
                    {locale === "pl"
                      ? "Jak powstaje ocena"
                      : "How the assessment works"}{" "}
                    →
                  </TripLink>
                  <button
                    className="text-button source-refresh"
                    onClick={refresh}
                    disabled={loading}
                    aria-label={loading ? t.refreshing : t.refresh}
                  >
                    <Icon name="refresh" />
                    {loading ? t.refreshing : t.refresh}
                  </button>
                </Popover>
              )}
            </div>

            {slot ? (
              <>
                <Details
                  conditions={slot.conditions}
                  locale={locale}
                  compact
                  showMissingCeiling={operation === "arrival"}
                />
                <ReasonList
                  assessment={slot[operation]}
                  conditions={slot.conditions}
                  locale={locale}
                  codes={slot[operation].reasons.filter(
                    (reason) => reason !== cause?.code,
                  )}
                />
                <ScenarioSummary
                  period={slot}
                  operation={operation}
                  locale={locale}
                />
              </>
            ) : (
              <div className="empty-forecast">
                <p>{t.noSlot}</p>
                <button
                  className="text-button"
                  onClick={refresh}
                  disabled={loading}
                >
                  {t.refresh}
                </button>
              </div>
            )}
            {better &&
              selected &&
              Date.parse(better) > Date.parse(selected) &&
              (outlook.level ?? 0) >= 3 && (
                <button
                  className="improvement-link"
                  onClick={() => chooseTimelineTime(better)}
                >
                  <Icon name="right" />
                  <span>
                    {locale === "pl"
                      ? "Możliwa poprawa od"
                      : "Conditions may improve from"}{" "}
                    <strong>{formatTime(better, locale, true)}</strong>
                  </span>
                </button>
              )}
            <a
              className="selected-flight-status"
              href={`https://krakowairport.pl/${locale}/${
                locale === "pl"
                  ? `pasazer/loty/polaczenia/${operation === "arrival" ? "przyloty" : "odloty"}`
                  : `passenger/flights/destinations/${operation === "arrival" ? "arrivals" : "departures"}`
              }`}
            >
              {locale === "pl"
                ? operation === "arrival"
                  ? "Tablica przylotów"
                  : "Tablica odlotów"
                : operation === "arrival"
                  ? "Airport arrivals"
                  : "Airport departures"}
              <Icon name="up-right" />
            </a>
          </section>
        ) : (
          <section
            className="trip-result current-result"
            aria-labelledby="current-result-title"
          >
            <div className="trip-heading">
              <h3 id="current-result-title">
                <span className="current-result-label">
                  {locale === "pl" ? "Teraz" : "Now"}
                </span>
                <time dateTime={new Date(now).toISOString()}>
                  <strong>
                    {formatTime(new Date(now).toISOString(), locale)}
                  </strong>
                  <span className="selected-date">
                    {current.observedAt
                      ? `${locale === "pl" ? "Pomiar z" : "Report at"} ${formatTime(current.observedAt, locale)}`
                      : locale === "pl"
                        ? "Lotnisko Kraków-Balice"
                        : "Kraków Airport"}
                  </span>
                </time>
              </h3>
              <button
                className="current-refresh text-button"
                onClick={refresh}
                disabled={loading}
                aria-label={loading ? t.refreshing : t.refresh}
              >
                <Icon name="refresh" />
              </button>
            </div>
            {current.conditions ? (
              <Details
                conditions={current.conditions}
                locale={locale}
                compact
              />
            ) : (
              <p className="current-missing">
                {locale === "pl"
                  ? "Sprawdź ostatni pomiar lub odśwież dane."
                  : "Check the latest report or refresh the data."}
              </p>
            )}
          </section>
        )}
      </Timeline>
      {refreshError && (
        <div className="refresh-notice" role="status">
          <p>{refreshError}</p>
          <button className="text-button" onClick={refresh} disabled={loading}>
            {t.refresh}
          </button>
        </div>
      )}
    </>
  );
}
