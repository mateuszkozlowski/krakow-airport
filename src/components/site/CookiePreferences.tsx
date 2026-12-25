"use client";
import { useState } from "react";
import type { Locale } from "@/lib/weather/model";

export function CookiePreferences({ locale }: { locale: Locale }) {
  const [unavailable, setUnavailable] = useState(false);
  return (
    <div>
      <button
        className="text-button"
        onClick={() => {
          const consentWindow = window as Window & {
            revisitCkyConsent?: () => void;
          };
          if (typeof consentWindow.revisitCkyConsent === "function")
            consentWindow.revisitCkyConsent();
          else setUnavailable(true);
        }}
      >
        {locale === "pl" ? "Ustawienia plików cookie" : "Cookie preferences"}
      </button>
      {unavailable && (
        <p role="status">
          {locale === "pl"
            ? "Panel zgód jest teraz niedostępny. Dane tej strony możesz też usunąć w ustawieniach przeglądarki."
            : "The consent panel is currently unavailable. You can also remove this site's data in your browser settings."}
        </p>
      )}
    </div>
  );
}
