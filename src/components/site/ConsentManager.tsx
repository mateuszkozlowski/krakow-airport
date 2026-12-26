"use client";
import { useEffect, useRef, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import { GoogleAnalytics } from "@next/third-parties/google";
import { Analytics } from "@vercel/analytics/react";
import { SpeedInsights } from "@vercel/speed-insights/next";
import type { Locale } from "@/lib/weather/model";
import { TripLink } from "./TripLink";
import {
  chooseAnalytics,
  closeCookiePreferences,
  consentSnapshot,
  serverConsentSnapshot,
  startConsent,
  subscribeConsent,
} from "./consent-store";
import "./consent.css";

export function ConsentManager({
  gaId,
  locale,
}: {
  gaId?: string;
  locale: Locale;
}) {
  const pathname = usePathname();
  const pl = pathname ? pathname.split("/")[1] !== "en" : locale === "pl";
  const state = useSyncExternalStore(
    subscribeConsent,
    consentSnapshot,
    serverConsentSnapshot,
  );
  const panel = useRef<HTMLElement>(null);
  useEffect(() => startConsent(gaId), [gaId]);
  useEffect(() => {
    if (state.open) {
      panel.current?.querySelector<HTMLButtonElement>("button")?.focus();
    }
  }, [state.open, state.choice]);
  return (
    <>
      {state.initialized && state.open && (
        <section
          role="dialog"
          aria-describedby="krk-cookie-description"
          className="krk-cookie-notice"
          aria-labelledby="krk-cookie-title"
          ref={panel}
          onKeyDown={(event) => {
            if (event.key === "Escape") closeCookiePreferences();
          }}
        >
          <div className="krk-cookie-copy">
            <h2 id="krk-cookie-title">{pl ? "Pliki cookie" : "Cookies"}</h2>
            <p id="krk-cookie-description">
              {pl
                ? "Czy mogę zbierać statystyki odwiedzin? Używam Google Analytics i Vercel, aby poprawiać stronę."
                : "May I collect visit statistics? I use Google Analytics and Vercel to improve the site."}{" "}
              <TripLink href={pl ? "/pl/prywatnosc" : "/en/privacy"}>
                {pl ? "Prywatność" : "Privacy"}
              </TripLink>
            </p>
          </div>
          <div className="krk-cookie-actions">
            <button type="button" onClick={() => chooseAnalytics(false)}>
              {pl ? "Nie zgadzam się" : "Do not agree"}
            </button>
            <button type="button" onClick={() => chooseAnalytics(true)}>
              {pl ? "Zgadzam się" : "I agree"}
            </button>
          </div>
          {state.error && (
            <p role="status">
              {pl
                ? "Nie udało się zapisać wyboru. Statystyki pozostają wyłączone."
                : "Could not save your choice. Analytics remains off."}
            </p>
          )}
          {state.choice !== null && (
            <button
              type="button"
              className="krk-cookie-close"
              onClick={closeCookiePreferences}
              aria-label={
                pl ? "Zamknij ustawienia cookies" : "Close cookie settings"
              }
            >
              ×
            </button>
          )}
        </section>
      )}
      {state.choice === true && (
        <>
          {gaId && <GoogleAnalytics gaId={gaId} />}
          <Analytics
            beforeSend={(event) =>
              consentSnapshot().choice === true ? event : null
            }
          />
          <SpeedInsights
            beforeSend={(event) =>
              consentSnapshot().choice === true ? event : null
            }
          />
        </>
      )}
    </>
  );
}
