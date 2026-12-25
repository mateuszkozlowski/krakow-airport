import { TripLink as Link } from "@/components/site/TripLink";
import type { Locale } from "@/lib/weather/model";
import { guidePath, guides, reviewedAt, type GuideId } from "@/lib/guides";
import { site } from "@/lib/seo";
import { GuideList } from "./GuideList";
import "./guides.css";

export function GuideIndex({ locale }: { locale: Locale }) {
  const pl = locale === "pl";
  const title = pl
    ? "Poradniki dla pasażerów z Balic"
    : "Kraków Airport passenger guides";
  const groups: { id: string; title: string; ids: GuideId[] }[] = [
    {
      id: "changed-flight",
      title: pl ? "Gdy zmieniają się plany" : "When plans change",
      ids: ["delay", "cancelled", "diverted"],
    },
    {
      id: "prepare-and-claim",
      title: pl
        ? "Przygotowanie i prawa pasażera"
        : "Preparation and passenger rights",
      ids: ["fog", "care", "rights"],
    },
  ];
  const structured = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: title,
    url: `${site}${guidePath(locale)}`,
    inLanguage: pl ? "pl-PL" : "en-GB",
    dateModified: reviewedAt,
    mainEntity: {
      "@type": "ItemList",
      itemListElement: groups
        .flatMap((group) => group.ids)
        .map((id, index) => ({
          "@type": "ListItem",
          position: index + 1,
          name: guides[locale][id].title,
          url: `${site}${guidePath(locale, id)}`,
        })),
    },
  };
  return (
    <section
      className="guides-index passenger-guides"
      aria-labelledby="guides-title"
    >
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
            ? "Wybierz swoją sytuację. Sprawdź kolejne kroki, potrzebne dokumenty i prawa pasażera."
            : "Choose your situation. Find the next steps, documents to keep and passenger rights."}
        </p>
      </header>
      <div className="guide-index-topics">
        {groups.map((group) => (
          <section key={group.id} aria-labelledby={`topics-${group.id}`}>
            <h2 id={`topics-${group.id}`}>{group.title}</h2>
            <GuideList locale={locale} ids={group.ids} shortTitles />
          </section>
        ))}
      </div>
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
                ? "Wybór po odwołaniu lotu. Przy opóźnieniu co najmniej 5 godzin możesz też zrezygnować z podróży na zasadach opisanych w poradniku."
                : "Your choice after a cancellation. A delay of at least 5 hours can also allow you to abandon the journey under the rules explained in the delay guide."}
            </li>
            <li>
              <Link href={guidePath(locale, "care")}>
                {pl ? "Opieka podczas oczekiwania" : "Care while waiting"}
              </Link>
              {pl
                ? "Posiłki, potrzebny hotel i transport. Pogoda nie znosi automatycznie tych obowiązków linii."
                : "Meals, a necessary hotel and transfers. Weather does not automatically remove these airline obligations."}
            </li>
            <li>
              <Link href={guidePath(locale, "rights")}>
                {pl ? "Odszkodowanie ryczałtowe" : "Fixed compensation"}
              </Link>
              {pl
                ? "Sprawdź przyczynę, przebieg podróży i kwotę. Reklamację możesz wysłać bezpośrednio do przewoźnika."
                : "Check the cause, your journey and the amount. You can claim directly from the airline."}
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
