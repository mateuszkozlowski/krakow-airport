import { TripLink as Link } from "@/components/site/TripLink";
import { guidePath } from "@/lib/guides";
import type { Locale } from "@/lib/weather/model";
import { CookiePreferences } from "./CookiePreferences";
import { informationTitle, type InformationKind } from "@/lib/site-pages";

export function InformationPage({
  locale,
  kind,
}: {
  locale: Locale;
  kind: InformationKind;
}) {
  const pl = locale === "pl";
  return (
    <article className="article information-page">
      <h1>{informationTitle(locale, kind)}</h1>
      {kind === "about" ? (
        <>
          <p>
            {pl
              ? "Nazywam się Mateusz Kozłowski. Stworzyłem KRK.flights, żeby łatwiej sprawdzać pogodę w Balicach przed podróżą."
              : "I'm Mateusz Kozłowski. I built KRK.flights to make it easier to check the weather at Kraków Airport before travelling."}
          </p>
          <h2>{pl ? "Co znajdziesz na stronie" : "What is on this site"}</h2>
          <p>
            {pl
              ? "Oś pokazuje warunki na godzinę przylotu lub odlotu: widzialność, chmury i wiatr. Korzysta z pomiarów lotniskowych METAR, prognoz TAF oraz danych Open-Meteo. Status konkretnego lotu potwierdzisz u przewoźnika."
              : "The timeline shows visibility, clouds and wind for your arrival or departure time. It uses airport METAR observations, TAF forecasts and Open-Meteo data. Your airline confirms the status of an individual flight."}
          </p>
          <p>
            <Link href={guidePath(locale)}>{pl ? "Poradniki" : "Guides"}</Link>
            {pl
              ? " pomagają przy opóźnieniu, odwołaniu i przekierowaniu. Podaję źródła oraz datę sprawdzenia informacji."
              : " cover delays, cancellations and diversions. Each includes sources and a review date."}
          </p>
          <h2>{pl ? "Autor i kontakt" : "Author and contact"}</h2>
          <p>
            {pl
              ? "Uwagi do strony i poprawki w poradnikach: "
              : "Site feedback and guide corrections: "}
            <a href="mailto:hi@mateuszkozlowski.xyz">hi@mateuszkozlowski.xyz</a>
            .{" "}
            {pl
              ? "W wiadomości podaj adres strony."
              : "Please include the page address."}
          </p>
          <p>
            {pl ? "Więcej o autorze: " : "More about the author: "}
            <a href="https://mateuszkozlowski.xyz" rel="author">
              mateuszkozlowski.xyz ↗
            </a>
            .
          </p>
          <h2>{pl ? "Linki partnerskie" : "Affiliate links"}</h2>
          <p>
            {pl
              ? "Przy części poradników jest oferta AirHelp. Oznaczam ją jako reklamę i informuję o prowizji. Płatna współpraca nie zmienia ocen na osi pogody ani opisu praw pasażera."
              : "Some guides include an AirHelp offer. It is labelled as advertising and explains the commission. Paid partnerships do not change the weather assessment or passenger-rights information."}
          </p>
        </>
      ) : (
        <>
          <p>
            {pl
              ? "Ostatnia aktualizacja: 25 grudnia 2026."
              : "Last updated: 25 December 2026."}
          </p>
          <p>
            {pl
              ? "Administratorem strony jest Mateusz Kozłowski. Poniżej opisuję dane używane przez KRK.flights."
              : "This site is operated by Mateusz Kozłowski. This page explains the data used by KRK.flights."}
          </p>
          <h2>{pl ? "Korzystanie ze strony" : "Using the site"}</h2>
          <p>
            {pl
              ? "Nie potrzebujesz konta. Wybrana godzina oraz informacja o przylocie lub odlocie mogą znaleźć się w adresie strony, który udostępniasz. Nie wpisuj do niego numeru rezerwacji ani danych pasażera."
              : "No account is needed. Your chosen time and arrival or departure choice can appear in the page URL you share. Do not put booking references or passenger details in that URL."}
          </p>
          <p>
            {pl
              ? "Hosting Vercel przetwarza dane techniczne potrzebne do dostarczenia strony, takie jak adres IP, czas żądania i informacje o przeglądarce."
              : "Vercel hosting processes technical data needed to deliver the site, such as IP addresses, request times and browser information."}
          </p>
          <h2>{pl ? "Analityka i pliki cookie" : "Analytics and cookies"}</h2>
          <p>
            {pl
              ? "Google Analytics, Vercel Analytics i Speed Insights uruchamiam dopiero po zgodzie na analitykę. Lokalny zapis wyboru wygasa po 180 dniach. CookieYes pomaga obsługiwać zgodę i zachowuje jej własny zapis. Zgodę możesz zmienić poniżej. Po jej cofnięciu usuwam pliki cookie analityki i odświeżam bieżącą stronę, aby zatrzymać działające skrypty."
              : "Google Analytics, Vercel Analytics and Speed Insights start only after you allow analytics. The local preference expires after 180 days. CookieYes helps manage consent and keeps its own record. You can change your choice below. Withdrawing consent removes analytics cookies and reloads the current page to stop running scripts."}
          </p>
          <CookiePreferences locale={locale} />
          <h2>{pl ? "Przypomnienia" : "Reminders"}</h2>
          <p>
            {pl
              ? "Po włączeniu powiadomienia przeglądarkowego zapisuję adres usługi powiadomień, klucze subskrypcji, wybraną godzinę oraz informację o przylocie lub odlocie w prywatnej bazie danych Redis. Są potrzebne do wysłania przypomnienia. Możesz usunąć subskrypcję na stronie lub cofnąć zgodę przeglądarki. Dane subskrypcji wygasają po podróży. Przypomnienie do kalendarza pobierasz jako plik na swoje urządzenie."
              : "When you enable a browser notification, I store its notification endpoint, subscription keys, chosen time and arrival or departure choice in a private Redis database. These are needed to send the reminder. You can remove the subscription on the site or revoke browser permission. Subscription data expires after the journey. Calendar reminders are downloaded as a file to your device."}
          </p>
          <h2>{pl ? "Linki do partnerów" : "Partner links"}</h2>
          <p>
            {pl
              ? "Link AirHelp zawiera identyfikator partnera KRK.flights. Po przejściu obowiązują zasady AirHelp dotyczące danych i plików cookie. Kliknięcie może zostać zliczone jako zdarzenie analityczne. Nie przekazuję przez link numeru rezerwacji ani danych pasażera."
              : "The AirHelp link contains the KRK.flights affiliate identifier. AirHelp's privacy and cookie rules apply after you follow it. A click may be recorded as an analytics event. The link does not send a booking reference or passenger details."}
          </p>
          <h2>{pl ? "Twoje dane" : "Your data"}</h2>
          <p>
            {pl
              ? "W sprawie dostępu do danych, ich poprawienia, usunięcia, ograniczenia przetwarzania lub sprzeciwu napisz na "
              : "For access, correction, erasure, restriction or an objection concerning your data, contact "}
            <a href="mailto:hi@mateuszkozlowski.xyz">hi@mateuszkozlowski.xyz</a>
            .{" "}
            {pl
              ? "Zakres uprawnień zależy od podstawy przetwarzania. Możesz też złożyć skargę do Prezesa UODO."
              : "The applicable rights depend on the processing basis. You may also complain to the Polish data protection authority, UODO."}
          </p>
          <ul>
            <li>
              <a href="https://vercel.com/legal/privacy-policy">Vercel</a>
            </li>
            <li>
              <a href="https://policies.google.com/privacy">Google</a>
            </li>
            <li>
              <a href="https://www.cookieyes.com/privacy-policy/">CookieYes</a>
            </li>
            <li>
              <a href="https://www.airhelp.com/en/privacy-policy/">AirHelp</a>
            </li>
            <li>
              <a href="https://uodo.gov.pl/">UODO</a>
            </li>
          </ul>
        </>
      )}
      <Link className="back-to-weather" href={`/${locale}`}>
        {pl ? "← Wróć do pogody" : "← Back to weather"}
      </Link>
    </article>
  );
}
