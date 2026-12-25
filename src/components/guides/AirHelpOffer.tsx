"use client";
import { sendGAEvent } from "@next/third-parties/google";
import type { Locale } from "@/lib/weather/model";
import { airHelpUrl } from "@/lib/partners";

export function AirHelpOffer({
  locale,
  placement,
}: {
  locale: Locale;
  placement: string;
}) {
  const pl = locale === "pl";
  return (
    <aside className="partner-offer" aria-labelledby="partner-title">
      <p className="partner-label">
        {pl ? "Reklama · link partnerski" : "Advertisement · affiliate link"}
      </p>
      <h2 id="partner-title">
        {pl ? "Wolisz zlecić sprawę?" : "Prefer someone to handle the claim?"}
      </h2>
      <p>
        {pl
          ? "AirHelp sprawdzi możliwość roszczenia i może poprowadzić sprawę. Standardowa opłata wynosi 35% odzyskanej kwoty, a przy działaniach prawnych łącznie 50%. Reklamację możesz też złożyć samodzielnie u linii, bez prowizji."
          : "AirHelp can check eligibility and handle a claim. Its standard fee is 35% of the recovered amount, rising to 50% if legal action is needed. You can also complain directly to the airline without an intermediary's commission."}
      </p>
      <a
        className="partner-link"
        href={airHelpUrl}
        rel="sponsored noopener noreferrer"
        target="_blank"
        onClick={() => {
          if (process.env.NEXT_PUBLIC_GA4_KEY)
            sendGAEvent("event", "affiliate_click", {
              partner: "airhelp",
              placement,
              language: locale,
            });
        }}
      >
        {pl
          ? "Sprawdź możliwość roszczenia w AirHelp"
          : "Check claim eligibility with AirHelp"}
        <span aria-hidden="true"> ↗</span>
        <span className="sr-only">{pl ? ", nowa karta" : ", new tab"}</span>
      </a>
      <p className="partner-disclosure">
        {pl
          ? "Jeśli skorzystasz z tego linku, mogę otrzymać prowizję. Samo sprawdzenie uprawnień jest bezpłatne."
          : "I may receive a commission if you use this link. Checking eligibility is free."}{" "}
        <a
          href={
            pl
              ? "https://www.airhelp.pl/nasze-oplaty/"
              : "https://www.airhelp.com/en/our-fees/"
          }
        >
          {pl ? "Cennik i warunki AirHelp" : "AirHelp fees and terms"}
        </a>
      </p>
    </aside>
  );
}
