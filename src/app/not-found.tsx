import { headers } from "next/headers";
import Link from "next/link";
import { NotFoundContent } from "@/components/site/NotFoundContent";
import { guidePath } from "@/lib/guide-paths";

export default async function NotFound() {
  const locale = (await headers()).get("x-krk-locale") === "en" ? "en" : "pl";
  return (
    <div className="site-wrap">
      <header className="site-header">
        <Link className="brand" href={`/${locale}`}>
          KRK.flights
        </Link>
        <nav
          className="header-links"
          aria-label={locale === "pl" ? "Nawigacja" : "Navigation"}
        >
          <Link href={guidePath(locale)}>
            {locale === "pl" ? "Poradniki" : "Guides"}
          </Link>
          <Link href={locale === "pl" ? "/en" : "/pl"}>
            {locale === "pl" ? "EN" : "PL"}
          </Link>
        </nav>
      </header>
      <main id="main">
        <NotFoundContent locale={locale} />
      </main>
    </div>
  );
}
