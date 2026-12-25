"use client";
import { useState } from "react";
import type { Locale } from "@/lib/weather/model";

export function ClaimTemplate({
  value,
  locale,
}: {
  value: string;
  locale: Locale;
}) {
  const [message, setMessage] = useState("");
  return (
    <div className="claim-template-wrap">
      <button
        className="text-button"
        type="button"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(value);
            setMessage(locale === "pl" ? "Skopiowano." : "Copied.");
          } catch {
            setMessage(
              locale === "pl"
                ? "Zaznacz i skopiuj tekst poniżej."
                : "Select and copy the text below.",
            );
          }
        }}
      >
        {locale === "pl" ? "Skopiuj wzór" : "Copy template"}
      </button>
      <span className="template-status" role="status">
        {message}
      </span>
      <pre className="claim-template">{value}</pre>
    </div>
  );
}
