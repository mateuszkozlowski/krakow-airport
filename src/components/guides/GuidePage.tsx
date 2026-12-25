import { TripLink as Link } from "@/components/site/TripLink";
import { guidePath, reviewedAt, type Guide } from "@/lib/guides";
import type { Locale } from "@/lib/weather/model";
import { site } from "@/lib/seo";
import { GuideList } from "./GuideList";
import { AirHelpOffer } from "./AirHelpOffer";
import { ClaimTemplate } from "./ClaimTemplate";
import "./guides.css";

export function GuidePage({ guide, locale }: { guide: Guide; locale: Locale }) {
  const pl = locale === "pl";
  const url = `${site}${guidePath(locale, guide.id)}`;
  const structured = {
    "@context": "https://schema.org",
    "@type": "Article",
    "@id": `${url}#article`,
    url,
    headline: guide.title,
    description: guide.description,
    datePublished: reviewedAt,
    dateModified: reviewedAt,
    inLanguage: pl ? "pl-PL" : "en-GB",
    mainEntityOfPage: url,
    image: `${site}/api/og?lang=${locale}&topic=guides`,
    citation: guide.sources.map((source) => source.href),
    author: {
      "@type": "Person",
      name: "Mateusz Kozłowski",
      url: "https://mateuszkozlowski.xyz",
    },
    publisher: { "@type": "Organization", name: "KRK.flights", url: site },
  };
  const breadcrumbs = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      {
        "@type": "ListItem",
        position: 1,
        name: pl ? "Pogoda w Balicach" : "Kraków Airport weather",
        item: `${site}/${locale}`,
      },
      {
        "@type": "ListItem",
        position: 2,
        name: pl ? "Poradniki" : "Guides",
        item: `${site}${guidePath(locale)}`,
      },
      {
        "@type": "ListItem",
        position: 3,
        name: guide.shortTitle,
        item: url,
      },
    ],
  };
  return (
    <div className="guide-page passenger-guide">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(structured).replace(/</g, "\\u003c"),
        }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(breadcrumbs).replace(/</g, "\\u003c"),
        }}
      />
      <nav
        className="breadcrumbs"
        aria-label={pl ? "Ścieżka strony" : "Breadcrumb"}
      >
        <Link href={`/${locale}`}>
          {pl ? "Pogoda w Balicach" : "Kraków Airport weather"}
        </Link>
        <span aria-hidden="true">/</span>
        <Link href={guidePath(locale)}>{pl ? "Poradniki" : "Guides"}</Link>
        <span aria-hidden="true">/</span>
        <span aria-current="page">{guide.shortTitle}</span>
      </nav>
      <header className="guide-header">
        <h1>{guide.title}</h1>
        <p className="guide-meta">
          <a href="https://mateuszkozlowski.xyz" rel="author">
            Mateusz Kozłowski
          </a>
          <span aria-hidden="true">·</span>
          <time dateTime={reviewedAt}>
            {pl ? "Sprawdzono 25 grudnia 2026" : "Reviewed 25 December 2026"}
          </time>
          <span aria-hidden="true">·</span>
          <span>{guide.minutes} min</span>
        </p>
        <p className="guide-answer">{guide.answer}</p>
      </header>
      <div className="guide-layout">
        <nav
          className="guide-toc"
          aria-label={pl ? "W tym poradniku" : "In this guide"}
        >
          <span>{pl ? "W tym poradniku" : "In this guide"}</span>
          <ol>
            {guide.sections.map((section) => (
              <li key={section.id}>
                <a href={`#${section.id}`}>{section.title}</a>
              </li>
            ))}
          </ol>
        </nav>
        <article className="guide-body" aria-label={guide.title}>
          {guide.sections.map((section) => (
            <section id={section.id} key={section.id}>
              <h2>{section.title}</h2>
              {section.paragraphs?.map((paragraph, i) => (
                <p key={i}>{paragraph}</p>
              ))}
              {section.steps && (
                <ol className="guide-steps">
                  {section.steps.map((step, i) => (
                    <li key={i}>{step}</li>
                  ))}
                </ol>
              )}
              {section.bullets && (
                <ul>
                  {section.bullets.map((item, i) => (
                    <li key={i}>{item}</li>
                  ))}
                </ul>
              )}
              {section.table && (
                <div className="guide-table">
                  <table>
                    <caption className="sr-only">
                      {section.table.caption}
                    </caption>
                    <thead>
                      <tr>
                        {section.table.headers.map((header) => (
                          <th key={header} scope="col">
                            {header}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {section.table.rows.map((row, i) => (
                        <tr key={i}>
                          {row.map((cell, j) =>
                            j === 0 ? (
                              <th key={j} scope="row">
                                {cell}
                              </th>
                            ) : (
                              <td key={j}>{cell}</td>
                            ),
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              {section.template && (
                <ClaimTemplate value={section.template} locale={locale} />
              )}
              {section.links && (
                <ul className="guide-links">
                  {section.links.map((link) => (
                    <li key={link.href}>
                      {link.href.startsWith("/") ? (
                        <Link href={link.href}>{link.label}</Link>
                      ) : (
                        <a href={link.href}>
                          {link.label}
                          {"\u00a0"}
                          <span aria-hidden="true">↗</span>
                        </a>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </section>
          ))}
          <section
            className="guide-sources"
            aria-labelledby="guide-sources-title"
          >
            <h2 id="guide-sources-title">{pl ? "Źródła" : "Sources"}</h2>
            <ul>
              {guide.sources.map((source) => (
                <li key={source.href}>
                  <a href={source.href}>
                    {source.label}
                    {"\u00a0"}
                    <span aria-hidden="true">↗</span>
                  </a>
                </li>
              ))}
            </ul>
          </section>
          {guide.partner && (
            <AirHelpOffer locale={locale} placement={guide.id} />
          )}
          <section className="guide-related">
            <h2>{pl ? "Przyda się też" : "Also useful"}</h2>
            <GuideList locale={locale} ids={guide.related} compact />
          </section>
          <Link className="back-to-weather" href={`/${locale}`}>
            <span aria-hidden="true">←{"\u00a0"}</span>
            {pl ? "Sprawdź pogodę w Balicach" : "Check Kraków Airport weather"}
          </Link>
        </article>
      </div>
    </div>
  );
}
