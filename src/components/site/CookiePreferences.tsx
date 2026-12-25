"use client";
import type { Locale } from "@/lib/weather/model";
import { openCookiePreferences } from "./consent-store";
export function CookiePreferences({
  locale,
  compact = false,
}: {
  locale: Locale;
  compact?: boolean;
}) {
  return (
    <div className={compact ? "footer-cookie-control" : undefined}>
      <button
        type="button"
        className="text-button"
        data-cookie-control="ready"
        onClick={openCookiePreferences}
      >
        {compact
          ? locale === "pl"
            ? "Ustawienia cookies"
            : "Cookie settings"
          : locale === "pl"
            ? "Ustawienia plików cookie"
            : "Cookie preferences"}
      </button>
    </div>
  );
}
