"use client";
import { useState, useSyncExternalStore } from "react";
import type { Locale } from "@/lib/weather/model";

type ConsentWindow = Window & { revisitCkyConsent?: () => void };
function ready() {
  return typeof (window as ConsentWindow).revisitCkyConsent === "function";
}
function subscribe(listener: () => void) {
  if (ready()) return () => {};
  const notify = () => {
    listener();
    if (ready()) {
      observer.disconnect();
      clearInterval(timer);
    }
  };
  const observer = new MutationObserver(notify);
  observer.observe(document.body, { childList: true, subtree: true });
  const timer = setInterval(notify, 1000);
  return () => {
    observer.disconnect();
    clearInterval(timer);
  };
}
export function CookiePreferences({
  locale,
  compact = false,
}: {
  locale: Locale;
  compact?: boolean;
}) {
  const [unavailable, setUnavailable] = useState(false);
  const available = useSyncExternalStore(subscribe, ready, () => false);
  return (
    <div className={compact ? "footer-cookie-control" : undefined}>
      <button
        type="button"
        className="text-button"
        data-cookie-control={available ? "ready" : undefined}
        onClick={() => {
          if (ready()) {
            (window as ConsentWindow).revisitCkyConsent!();
            setUnavailable(false);
          } else setUnavailable(true);
        }}
      >
        {compact
          ? locale === "pl"
            ? "Ustawienia cookies"
            : "Cookie settings"
          : locale === "pl"
            ? "Ustawienia plików cookie"
            : "Cookie preferences"}
      </button>
      {unavailable && (
        <p role="status">
          {locale === "pl"
            ? "Panel zgód jest teraz niedostępny. Dane tej strony możesz też usunąć w ustawieniach przeglądarki."
            : "The consent panel is currently unavailable. You can also remove this site's data in browser settings."}
        </p>
      )}
    </div>
  );
}
