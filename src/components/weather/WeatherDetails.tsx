import type { Conditions, Locale } from "@/lib/weather/model";
import { text } from "@/lib/weather/copy";
import {
  runwayTrend,
  runwayVisibility,
  windDescription,
  windSpeed,
  visibilityText,
} from "@/lib/weather/presentation";
import { Icon } from "./Icon";

function Value({ value, compact }: { value: string; compact: boolean }) {
  const parts = compact ? /^(.*) (km\/h|km|m)$/.exec(value) : null;
  return parts ? (
    <>
      <span className="metric-number">{parts[1]}</span>{" "}
      <span className="metric-unit">{parts[2]}</span>
    </>
  ) : (
    value
  );
}

function sameWind(
  a: Conditions["wind"],
  b: Conditions["wind"],
  locale: Locale,
) {
  if (!a || !b) return a === b;
  return (
    windDescription(a, locale) === windDescription(b, locale) &&
    windSpeed(a.speed) === windSpeed(b.speed) &&
    (a.gust === null ? null : windSpeed(a.gust)) ===
      (b.gust === null ? null : windSpeed(b.gust)) &&
    a.variable === b.variable
  );
}

function sameRvr(a: Conditions["rvr"][number], b: Conditions["rvr"][number]) {
  return (
    a.runway === b.runway &&
    a.min === b.min &&
    a.max === b.max &&
    a.minQualifier === b.minQualifier &&
    a.maxQualifier === b.maxQualifier &&
    a.trend === b.trend
  );
}

export function WeatherDetails({
  conditions: c,
  locale,
  compact = false,
  comparedTo,
  inline = false,
  labelsVisible = false,
  shortLabels = false,
  showMissingCeiling = false,
}: {
  conditions: Conditions;
  locale: Locale;
  compact?: boolean;
  comparedTo?: Conditions;
  inline?: boolean;
  labelsVisible?: boolean;
  shortLabels?: boolean;
  showMissingCeiling?: boolean;
}) {
  const t = text[locale];
  const showVisibility = !comparedTo || c.visibility !== comparedTo.visibility;
  const showCeiling =
    (!compact ||
      (c.ceiling !== null && c.ceiling <= 1000) ||
      (showMissingCeiling && c.ceiling === null && !c.cavok)) &&
    (!comparedTo ||
      c.ceiling !== comparedTo.ceiling ||
      c.cavok !== comparedTo.cavok);
  const showWind =
    (!compact || (c.wind !== null && (c.wind.speed > 0 || !!c.wind.gust))) &&
    (!comparedTo || !sameWind(c.wind, comparedTo.wind, locale));
  const rvr = c.rvr.filter(
    (reading) => !comparedTo?.rvr.some((base) => sameRvr(reading, base)),
  );
  const missingRvr =
    comparedTo?.rvr.filter(
      (base) => !c.rvr.some((reading) => reading.runway === base.runway),
    ) ?? [];
  if (
    !showVisibility &&
    !showCeiling &&
    !showWind &&
    !rvr.length &&
    !missingRvr.length
  )
    return null;
  return (
    <dl
      className={`weather-values${compact ? " weather-values-compact" : ""}${inline ? " weather-values-inline" : ""}`}
      data-metrics={
        Number(showVisibility) + Number(showCeiling) + Number(showWind)
      }
    >
      {showVisibility && (
        <div>
          <dt title={t.visibility}>
            <Icon name="visibility" />
            <span className={inline && !labelsVisible ? "sr-only" : undefined}>
              {t.visibility}
            </span>
          </dt>
          <dd>
            <Value
              value={visibilityText(c.visibility, locale)}
              compact={compact}
            />
          </dd>
        </div>
      )}
      {showCeiling && (
        <div>
          <dt title={t.ceiling}>
            <Icon name="cloud" />
            <span className={inline && !labelsVisible ? "sr-only" : undefined}>
              {compact || shortLabels ? t.weatherNames.cloudy : t.ceiling}
              {inline && !shortLabels ? ` (${t.aboveGround})` : ""}
            </span>
          </dt>
          <dd
            className={
              showMissingCeiling && c.ceiling === null && !c.cavok
                ? "weather-missing-value"
                : !compact && c.ceiling === null && c.cavok
                  ? "weather-description"
                  : undefined
            }
            title={c.ceiling === null && c.cavok ? t.noLowCloud : undefined}
          >
            <Value
              compact={compact}
              value={
                c.ceiling === null
                  ? c.cavok && !compact
                    ? t.noLowCloud
                    : showMissingCeiling
                      ? locale === "pl"
                        ? "Brak danych"
                        : "No data"
                      : "—"
                  : `${Math.round(c.ceiling * 0.3048)} m`
              }
            />
          </dd>
          {!inline && (
            <span className="metric-note">
              {c.ceiling === null
                ? c.cavok
                  ? ""
                  : t.notReported
                : t.aboveGround}
            </span>
          )}
        </div>
      )}
      {showWind && (
        <div>
          <dt title={t.wind}>
            <Icon
              name={
                c.wind?.variable ||
                c.wind?.direction === null ||
                c.wind?.from !== undefined
                  ? "variable"
                  : "wind"
              }
            />
            <span className={inline && !labelsVisible ? "sr-only" : undefined}>
              {t.wind}
            </span>
          </dt>
          <dd>
            <Value
              value={c.wind ? windSpeed(c.wind.speed) : "—"}
              compact={compact}
            />
          </dd>
          <span className="metric-note">
            {windDescription(c.wind, locale)}
            {c.wind?.gust ? ` · ${t.gusts} ${windSpeed(c.wind.gust)}` : ""}
          </span>
        </div>
      )}
      {rvr.map((r) => (
        <div key={r.runway} className="runway-reading">
          <dt>
            <Icon name="runway" />
            {t.runway} {r.runway}
          </dt>
          <dd>{runwayVisibility(r, locale)}</dd>
          <span className="metric-note">{runwayTrend(r.trend, locale)}</span>
        </div>
      ))}
      {missingRvr.map((r) => (
        <div key={r.runway} className="runway-reading">
          <dt>
            <Icon name="runway" />
            {t.runway} {r.runway}
          </dt>
          <dd>—</dd>
          <span className="metric-note">{t.notReported}</span>
        </div>
      ))}
    </dl>
  );
}
