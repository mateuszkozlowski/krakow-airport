"use client";

import { useCallback, useEffect, useId, useRef } from "react";
import type { Locale, Snapshot } from "@/lib/weather/model";
import { slugs, text } from "@/lib/weather/copy";
import { weatherSymbol } from "@/lib/weather/presentation";
import { formatTime } from "@/lib/weather/time";
import { TripLink } from "@/components/site/TripLink";
import { Icon } from "./Icon";
import { WeatherDetails } from "./WeatherDetails";
import { SheetHandle } from "./SheetHandle";
import { acquirePageScrollLock } from "./page-scroll-lock";

export function CurrentWeather({
  snapshot,
  locale,
  now,
  onRefresh,
  loading,
  onReturn,
}: {
  snapshot: Snapshot;
  locale: Locale;
  now: number;
  onRefresh: () => void;
  loading: boolean;
  onReturn?: () => void;
}) {
  const id = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const releaseScroll = useRef<(() => void) | null>(null);
  const hasObservation = snapshot.observed !== null;
  const restoreScroll = useCallback(() => {
    releaseScroll.current?.();
    releaseScroll.current = null;
  }, []);

  useEffect(() => {
    if (!hasObservation) restoreScroll();
    return restoreScroll;
  }, [hasObservation, restoreScroll]);

  const observed = snapshot.observed;
  if (!observed)
    return onReturn ? (
      <button
        type="button"
        className="airport-now airport-now-return"
        onClick={onReturn}
      >
        <Icon name="return" />
        {locale === "pl" ? "Teraz" : "Now"}
      </button>
    ) : null;

  const t = text[locale];
  const symbol = weatherSymbol(observed.conditions);
  const temperature = observed.conditions.temperature;
  const temperatureText =
    temperature !== null && Number.isFinite(temperature)
      ? `${new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format(temperature)}°C`
      : null;
  const reportedAt = Date.parse(observed.at);
  const fetchedAt = Date.parse(snapshot.sources.metar.fetchedAt ?? "");
  const isFresh =
    snapshot.sources.metar.state === "fresh" &&
    Number.isFinite(now) &&
    Number.isFinite(reportedAt) &&
    now >= reportedAt &&
    now - reportedAt <= 90 * 60000 &&
    Number.isFinite(fetchedAt) &&
    now >= fetchedAt &&
    now - fetchedAt <= 10 * 60000;
  const state =
    snapshot.sources.metar.state === "fresh" && !isFresh
      ? "stale"
      : snapshot.sources.metar.state;
  const label = isFresh
    ? locale === "pl"
      ? "Pogoda teraz na lotnisku"
      : "Current airport weather"
    : locale === "pl"
      ? "Ostatni pomiar na lotnisku"
      : "Latest airport report";
  const closeLabel = locale === "pl" ? "Zamknij" : "Close";

  function show() {
    const sheet = dialog.current;
    if (!sheet || sheet.open) return;
    sheet.showModal();
    releaseScroll.current ??= acquirePageScrollLock();
  }

  return (
    <>
      <button
        ref={trigger}
        type="button"
        className="airport-now"
        aria-label={
          onReturn
            ? locale === "pl"
              ? "Wróć do bieżących warunków"
              : "Return to current conditions"
            : label
        }
        title={onReturn ? (locale === "pl" ? "Teraz" : "Now") : label}
        aria-haspopup={onReturn ? undefined : "dialog"}
        aria-controls={onReturn ? undefined : id}
        onClick={onReturn ?? show}
      >
        <Icon name={onReturn ? "return" : symbol.icon} weather={!onReturn} />
        {onReturn ? (
          <span>{locale === "pl" ? "Teraz" : "Now"}</span>
        ) : !isFresh || !temperatureText ? (
          <span>{locale === "pl" ? "Pomiar" : "Report"}</span>
        ) : null}
        {isFresh && temperatureText && <span>{temperatureText}</span>}
      </button>
      <dialog
        ref={dialog}
        id={id}
        className="current-weather-sheet"
        aria-labelledby={`${id}-title`}
        onClose={() => {
          if (dialog.current?.open) return;
          restoreScroll();
          trigger.current?.focus({ preventScroll: true });
        }}
        onClick={(event) => {
          if (event.target !== event.currentTarget) return;
          const bounds = event.currentTarget.getBoundingClientRect();
          if (
            event.clientX < bounds.left ||
            event.clientX > bounds.right ||
            event.clientY < bounds.top ||
            event.clientY > bounds.bottom
          )
            event.currentTarget.close();
        }}
      >
        <SheetHandle onDismiss={() => dialog.current?.close()} />
        <div className="current-weather-header">
          <h2 id={`${id}-title`}>
            {isFresh
              ? locale === "pl"
                ? "Pogoda teraz"
                : "Weather now"
              : locale === "pl"
                ? "Ostatni pomiar"
                : "Latest report"}
          </h2>
          <button
            type="button"
            className="current-weather-close"
            aria-label={closeLabel}
            title={closeLabel}
            onClick={() => dialog.current?.close()}
          >
            <Icon name="close" />
          </button>
        </div>
        <p className="current-weather-time">
          {t.measurement}:{" "}
          {Number.isFinite(reportedAt) ? (
            <time dateTime={observed.at}>
              {formatTime(observed.at, locale, true)}
            </time>
          ) : (
            t.unavailable
          )}{" "}
          · {t[state]}
        </p>
        {temperatureText && (
          <p className="current-weather-temperature">{temperatureText}</p>
        )}
        {symbol.key !== "goodVisibility" &&
          symbol.key !== "unspecified" &&
          symbol.key !== "clear" && (
            <p className="current-weather-condition">
              {t.weatherNames[symbol.key]}
            </p>
          )}
        <WeatherDetails
          conditions={observed.conditions}
          locale={locale}
          compact
        />
        <div className="current-weather-actions">
          <TripLink href={`/${locale}/${slugs[locale].methodology}`}>
            {locale === "pl"
              ? "Jak oceniamy pogodę"
              : "How we assess the weather"}
          </TripLink>
          <button
            type="button"
            className="text-button"
            onClick={onRefresh}
            disabled={loading}
            aria-label={loading ? t.refreshing : t.refresh}
          >
            <Icon name="refresh" />
            {loading ? t.refreshing : t.refresh}
          </button>
        </div>
      </dialog>
    </>
  );
}
