import type { Locale } from "@/lib/weather/model";
import { GuideList } from "./GuideList";

export function GuideIndex({ locale }: { locale: Locale }) {
  return (
    <section className="guides-index" aria-labelledby="guides-title">
      <header className="guides-heading">
        <h1 id="guides-title">{locale === "pl" ? "Poradniki" : "Guides"}</h1>
        <p>
          {locale === "pl"
            ? "Przed lotem i gdy zmieniają się plany."
            : "Before flying and when plans change."}
        </p>
      </header>
      <GuideList locale={locale} />
    </section>
  );
}
