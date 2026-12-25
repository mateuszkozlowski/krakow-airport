import { TripLink as Link } from "@/components/site/TripLink";
import type { Locale } from "@/lib/weather/model";
import { guideIds, guidePath, guides, reviewedAt } from "@/lib/guides";
import { site } from "@/lib/seo";
import { GuideList } from "./GuideList";

export function GuideIndex({ locale }: { locale: Locale }) {
  const pl = locale === "pl";
  const title = pl
    ? "Poradniki dla pasażerów z Balic"
    : "Kraków Airport passenger guides";
  const structured = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: title,
    url: `${site}${guidePath(locale)}`,
    inLanguage: pl ? "pl-PL" : "en-GB",
    dateModified: reviewedAt,
    mainEntity: {
      "@type": "ItemList",
      itemListElement: guideIds.map((id, index) => ({
        "@type": "ListItem",
        position: index + 1,
        name: guides[locale][id].title,
        url: `${site}${guidePath(locale, id)}`,
      })),
    },
  };
  return (
    <section className="guides-index" aria-labelledby="guides-title">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(structured).replace(/</g, "\\u003c"),
        }}
      />
      <header className="guides-heading">
        <h1 id="guides-title">{title}</h1>
        <p>
          {pl
            ? "Sprawdź, co zrobić przed lotem i po zmianie planów. Wybierz sytuację: mgła, opóźnienie, odwołanie albo lądowanie na innym lotnisku."
            : "Find the next steps before flying or when plans change. Choose your situation: fog, a delay, a cancellation or a landing at another airport."}
        </p>
      </header>
      <GuideList locale={locale} />
      <div className="guide-body">
        <section aria-labelledby="guide-choices-title">
          <h2 id="guide-choices-title">
            {pl
              ? "Zwrot biletu, opieka czy odszkodowanie?"
              : "Ticket refund, care or compensation?"}
          </h2>
          <p>
            {pl
              ? "To osobne sprawy. Najpierw ustal z linią, jak dotrzesz do celu i jakiej pomocy potrzebujesz podczas oczekiwania. Następnie zachowaj dokumenty i wybierz właściwe żądanie."
              : "These are separate rights. First agree with the airline how you will reach your destination and what help you need while waiting. Then keep the documents and identify what you are claiming."}
          </p>
          <ul>
            <li>
              <Link
                href={`${guidePath(locale, "cancelled")}#${pl ? "wybor" : "choice"}`}
              >
                {pl
                  ? "Zwrot ceny biletu lub zmiana trasy"
                  : "Ticket reimbursement or rerouting"}
              </Link>
              {pl
                ? ": wybór po odwołaniu lotu. Przy opóźnieniu co najmniej 5 godzin możesz też zrezygnować z podróży na zasadach opisanych w poradniku."
                : ": your choice after a cancellation. A delay of at least 5 hours can also allow you to abandon the journey under the rules explained in the delay guide."}
            </li>
            <li>
              <Link href={guidePath(locale, "care")}>
                {pl ? "Opieka podczas oczekiwania" : "Care while waiting"}
              </Link>
              {pl
                ? ": posiłki, potrzebny hotel i transport. Pogoda nie znosi automatycznie tych obowiązków linii."
                : ": meals, a necessary hotel and transfers. Weather does not automatically remove these airline obligations."}
            </li>
            <li>
              <Link href={guidePath(locale, "rights")}>
                {pl ? "Odszkodowanie ryczałtowe" : "Fixed compensation"}
              </Link>
              {pl
                ? ": sprawdź przyczynę, przebieg podróży i kwotę. Reklamację możesz wysłać bezpośrednio do przewoźnika."
                : ": check the cause, your journey and the amount. You can claim directly from the airline."}
            </li>
          </ul>
          <p>
            <Link href={`/${locale}`}>
              {pl
                ? "Sprawdź pogodę na godzinę lotu w Balicach"
                : "Check the weather for your flight time at Kraków Airport"}
            </Link>
          </p>
        </section>
      </div>
    </section>
  );
}
