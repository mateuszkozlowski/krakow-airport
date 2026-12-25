import { notFound } from "next/navigation";
import { TripLink as Link } from "@/components/site/TripLink";
import { LanguageProvider } from "@/contexts/LanguageContext";
import { text, slugs } from "@/lib/weather/copy";
import { LanguageLinks } from "@/components/weather/LanguageLinks";
import { SiteNavigation } from "@/components/site/SiteNavigation";
import { guidePath } from "@/lib/guides";
import { CookiePreferences } from "@/components/site/CookiePreferences";
import { Icon } from "@/components/weather/Icon";
export default async function LocaleLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (locale !== "pl" && locale !== "en") notFound();
  const t = text[locale];
  return (
    <LanguageProvider initial={locale}>
      <div className="site-wrap">
        <a className="skip-link" href="#main">
          {locale === "pl" ? "Przejdź do treści" : "Skip to content"}
        </a>
        <header className="site-header">
          <Link className="brand" href={`/${locale}`}>
            <Icon name="up-right" /> KRK<span>.flights</span>
          </Link>
          <div className="header-links">
            <SiteNavigation locale={locale} />
            <LanguageLinks />
          </div>
        </header>
        <main id="main">{children}</main>
        <footer>
          <nav>
            <Link href={guidePath(locale)}>
              {locale === "pl" ? "Poradniki" : "Guides"}
            </Link>
            <Link href={`/${locale}/${slugs[locale].fog}`}>{t.fogGuide}</Link>
            <Link href={`/${locale}/${slugs[locale].methodology}`}>
              {t.methodology}
            </Link>
            <Link href={`/${locale}/${slugs[locale].accuracy}`}>
              {t.accuracy}
            </Link>
            <Link href={`/${locale}/${slugs[locale].rights}`}>{t.rights}</Link>
            <Link
              href={`/${locale}/${locale === "pl" ? "o-stronie" : "about"}`}
            >
              {locale === "pl" ? "O stronie i kontakt" : "About and contact"}
            </Link>
            <Link
              href={`/${locale}/${locale === "pl" ? "prywatnosc" : "privacy"}`}
            >
              {locale === "pl" ? "Prywatność" : "Privacy"}
            </Link>
          </nav>
          <CookiePreferences locale={locale} compact />
          <p>{t.footer}</p>
          <p>
            {locale === "pl"
              ? "Pomiar i prognoza:"
              : "Measurement and forecast:"}{" "}
            <a href="https://aviationweather.gov/data/api/">
              NOAA AviationWeather.gov
            </a>{" "}
            ·{" "}
            <a href="https://open-meteo.com/">
              {locale === "pl"
                ? "Dane pogodowe Open-Meteo"
                : "Weather data by Open-Meteo"}
            </a>{" "}
            · <a href="https://www.krakowairport.pl/">Kraków Airport</a>
          </p>
          <p>
            {locale === "pl" ? "Autor:" : "Created by:"}{" "}
            <a href="https://mateuszkozlowski.xyz" rel="author">
              Mateusz Kozłowski
            </a>
          </p>
        </footer>
      </div>
    </LanguageProvider>
  );
}
