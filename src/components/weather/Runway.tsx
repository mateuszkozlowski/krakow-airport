"use client";

import { useEffect, useId, useMemo, useRef } from "react";
import type { Conditions, Locale, Scenario } from "@/lib/weather/model";
import { forecastAtmosphere } from "@/lib/weather/atmosphere";
import { runwayAppearance } from "@/lib/weather/runway-appearance";
import { visibilityText } from "@/lib/weather/presentation";
import type { RunwayScene } from "@/lib/weather/runway-scene";
import styles from "./Runway.module.css";

// A static, lightweight illustration remains available without JavaScript/WebGL.
function RunwayFallback({
  visibility,
  night,
}: {
  visibility: number;
  night: boolean;
}) {
  const id = useId().replace(/:/g, "");
  const y = (distance: number) => 48 + 12000 / distance;
  const half = (distance: number) => 18000 / distance;
  const light = night ? "#fff0bf" : "#e8eeef";
  return (
    <svg className={styles.fallback} viewBox="0 0 560 240" aria-hidden="true">
      <defs>
        <linearGradient id={`${id}-sky`} x2="0" y2="1">
          <stop stopColor={night ? "#122135" : "#6f9aa9"} />
          <stop offset="1" stopColor={night ? "#273748" : "#b4c5ca"} />
        </linearGradient>
        <linearGradient id={`${id}-fog`} x2="0" y2="1">
          <stop stopColor={night ? "#35424e" : "#c0cbd0"} />
          <stop
            offset="1"
            stopColor={night ? "#172738" : "#a6b7c0"}
            stopOpacity="0"
          />
        </linearGradient>
      </defs>
      <path fill={`url(#${id}-sky)`} d="M0 0H560V60H0Z" />
      <path fill={night ? "#17232a" : "#62796a"} d="M0 48H560V240H0Z" />
      <path fill={night ? "#16212d" : "#515d65"} d="M273 52H287L460 240H100Z" />
      {Array.from({ length: 22 }, (_, i) => {
        const distance = 65 + i * 70;
        const opacity = Math.exp((-3 * distance) / visibility);
        return (
          <g key={distance} opacity={opacity}>
            <path
              d={`M279 ${y(distance)}V${y(distance + 32)}`}
              stroke="#e2e9ec"
              strokeWidth={Math.max(0.8, 150 / distance)}
            />
            {[-1, 1].map((side) => (
              <circle
                key={side}
                cx={280 + side * half(distance)}
                cy={y(distance)}
                r={Math.max(0.9, 200 / distance)}
                fill={light}
              />
            ))}
          </g>
        );
      })}
      <path
        fill={`url(#${id}-fog)`}
        opacity={Math.min(0.96, 600 / visibility)}
        d="M0 0H560V240H0Z"
      />
    </svg>
  );
}

export function Runway({
  conditions,
  alternative,
  at,
  locale,
  scopeId,
}: {
  conditions: Conditions | null;
  alternative: Scenario | null;
  at: string;
  locale: Locale;
  scopeId: string;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const scene = useRef<RunwayScene | null>(null);
  // Horizontal visibility cannot illustrate a worse/bounded runway report.
  // Keep the actual RVR reading and assessment in Details; do not invent a scene.
  const conflictingRvr = conditions?.rvr.some(
    (reading) =>
      reading.minQualifier === "M" ||
      (conditions.visibility !== null && reading.min < conditions.visibility),
  );
  const appearance = useMemo(
    () => (conflictingRvr ? null : runwayAppearance(conditions)),
    [conditions, conflictingRvr],
  );
  const latest = useRef({ appearance, at });
  useEffect(() => {
    latest.current = { appearance, at };
    if (appearance) scene.current?.set(appearance, Date.parse(at));
  }, [appearance, at]);

  const hasAppearance = appearance !== null;
  useEffect(() => {
    const node = canvas.current;
    if (!node || !hasAppearance) return;
    let cancelled = false;
    let observer: ResizeObserver | null = null;
    void import("@/lib/weather/runway-scene")
      .then(({ RunwayScene }) => {
        if (cancelled) return;
        const instance = new RunwayScene(node);
        scene.current = instance;
        if (!instance.ok) return;
        const update = () => {
          // This geometry is shared by the distance markers below.
          const desktop = node.clientWidth >= 900;
          instance.geo = {
            y: desktop ? 0.39 : 0.48,
            x: desktop ? 0.74 : 0.5,
            f: node.clientHeight * (desktop ? 1.75 : 1.25),
            h: 20,
          };
          const value = latest.current;
          if (value.appearance)
            instance.set(value.appearance, Date.parse(value.at));
        };
        observer = new ResizeObserver(update);
        observer.observe(node);
        update();
      })
      .catch(() => {
        if (!cancelled) node.dataset.runwayState = "unavailable";
      });
    return () => {
      cancelled = true;
      observer?.disconnect();
      scene.current?.destroy();
      scene.current = null;
    };
  }, [hasAppearance]);

  if (!appearance) return null;

  const visibility = conditions?.visibility ?? null;
  const lower = alternative?.conditions.visibility;
  const alternativeVisibility =
    visibility !== null &&
    lower !== null &&
    lower !== undefined &&
    Number.isFinite(lower) &&
    lower >= 0 &&
    lower < visibility &&
    lower <= 2000
      ? lower
      : null;
  const alternativeText = alternative
    ? alternative.probability !== null
      ? locale === "pl"
        ? `${alternative.probability}% szans`
        : `${alternative.probability}% chance`
      : alternative.kind === "BECMG"
        ? locale === "pl"
          ? "Możliwa zmiana"
          : "May change"
        : locale === "pl"
          ? "Chwilami"
          : "At times"
    : "";
  const reading = (value: number) => visibilityText(value, locale);
  const description = appearance
    ? `${locale === "pl" ? "Schemat widzialności" : "Visibility illustration"}: ${reading(visibility!)}.${alternativeVisibility !== null ? ` ${alternativeText}: ${reading(alternativeVisibility)}.` : ""}`
    : locale === "pl"
      ? "Brak danych do ilustracji widzialności."
      : "Visibility illustration unavailable.";
  const top = (value: number) =>
    `${Math.min(76, 51 + 2300 / Math.max(50, value))}%`;
  const showBase =
    visibility !== null &&
    visibility <= 2000 &&
    (alternativeVisibility === null ||
      Math.abs(
        2300 / Math.max(50, visibility) -
          2300 / Math.max(50, alternativeVisibility),
      ) > 8);
  const night = forecastAtmosphere(at, conditions).light !== "day";

  return (
    <figure
      className={`${styles.runway} runway-scene`}
      role="img"
      aria-label={description}
      aria-describedby={scopeId}
      data-visibility={appearance ? visibility : undefined}
      data-at={at}
    >
      {appearance && (
        <>
          <RunwayFallback visibility={appearance.v} night={night} />
          <canvas ref={canvas} className={styles.canvas} aria-hidden="true" />
          <span className={styles.caption} aria-hidden="true">
            {locale === "pl" ? "Widzialność" : "Visibility"}
            {!showBase && <> · {reading(visibility!)}</>}
          </span>
          {showBase && (
            <span
              className={styles.marker}
              style={{ top: top(visibility!) }}
              aria-hidden="true"
            >
              {reading(visibility!)}
            </span>
          )}
          {alternativeVisibility !== null && (
            <span
              className={`${styles.marker} ${styles.alternative}`}
              style={{ top: top(alternativeVisibility) }}
              aria-hidden="true"
            >
              <span>{alternativeText}</span> {reading(alternativeVisibility)}
            </span>
          )}
        </>
      )}
    </figure>
  );
}
