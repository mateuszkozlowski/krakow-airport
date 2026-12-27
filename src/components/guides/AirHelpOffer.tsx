"use client";
import { sendGAEvent } from "@next/third-parties/google";
import type { Locale } from "@/lib/weather/model";
import { airHelpUrls } from "@/lib/partners";
import { consentSnapshot } from "@/components/site/consent-store";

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
      <h2 id="partner-title">{pl ? "Złóż reklamację" : "Make a claim"}</h2>
      <p>
        {pl ? "Możesz " : "You can "}
        <a href={pl ? "/pl/prawa-pasazera#samodzielnie" : "/en/passenger-rights#direct"}>
          {pl ? "złożyć reklamację samodzielnie" : "claim directly from the airline"}
        </a>
        {pl ? ", bez prowizji." : ", without a commission."}
      </p>
      <p>
        {pl
          ? "AirHelp sprawdzi sprawę bezpłatnie. Opłata za odzyskanie odszkodowania to standardowo 35%, a przy działaniach prawnych łącznie 50%. "
          : "AirHelp checks your claim for free. Its standard fee is 35% of recovered compensation, or 50% in total if legal action is needed. "}
        <a href={pl ? "https://www.airhelp.pl/nasze-oplaty/" : "https://www.airhelp.com/en/our-fees/"}>
          {pl ? "Cennik" : "Fees"}
        </a>.
      </p>
      <p className="partner-action">
        <a
          className="partner-link"
          href={airHelpUrls[locale]}
          rel="sponsored noopener noreferrer"
          target="_blank"
          onClick={() => {
            if (process.env.NEXT_PUBLIC_GA4_KEY && consentSnapshot().choice === true)
              sendGAEvent("event", "affiliate_click", { partner: "airhelp", placement, language: locale });
          }}
        >
          {pl ? "Sprawdź odszkodowanie w AirHelp" : "Check compensation with AirHelp"}
          <span aria-hidden="true">{"\u00a0"}↗</span>
          <span className="sr-only">{pl ? ", nowa karta" : ", new tab"}</span>
        </a>
        <span className="partner-label">{pl ? "Reklama · link partnerski" : "Advertisement · affiliate link"}</span>
      </p>
    </aside>
  );
}
