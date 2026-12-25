import Link from "next/link";
import { guidePath } from "@/lib/guide-paths";
import type { Locale } from "@/lib/weather/model";

export function NotFoundContent({ locale }: { locale: Locale }) {
  const pl = locale === "pl";
  return (
    <article className="article" lang={locale}>
      <p className="eyebrow">404 · KRK.flights</p>
      <h1>{pl ? "Nie ma takiej strony" : "This page could not be found"}</h1>
      <p>
        {pl
          ? "Sprawdź pogodę na godzinę lotu albo wybierz poradnik dla swojej sytuacji."
          : "Check the weather for your flight time or find a guide for your situation."}
      </p>
      <p>
        <Link className="button" href={`/${locale}`}>
          {pl ? "Sprawdź pogodę" : "Check the weather"}
        </Link>
      </p>
      <p>
        <Link href={guidePath(locale)}>
          {pl ? "Poradniki dla pasażerów" : "Passenger guides"}
        </Link>
      </p>
    </article>
  );
}
