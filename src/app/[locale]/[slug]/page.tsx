import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { TripLink as Link } from "@/components/site/TripLink";
import { seo } from "@/lib/seo";
import { slugs } from "@/lib/weather/copy";
import { getQuality } from "@/lib/weather/history";
import type { Locale } from "@/lib/weather/model";
import { WeatherMethodology } from "@/components/weather/WeatherMethodology";
import { FogModelGuide } from "@/components/weather/FogModelGuide";
import { guideBySlug, guidePath, reviewedAt } from "@/lib/guides";
import { GuidePage } from "@/components/guides/GuidePage";
import { GuideIndex } from "@/components/guides/GuideIndex";
import { InformationPage } from "@/components/site/InformationPage";
import {
  informationKind,
  informationSlugs,
  informationTitle,
} from "@/lib/site-pages";
export const maxDuration = 60;
type Params = { locale: string; slug: string };
function resolve({ locale, slug }: Params): {
  locale: Locale;
  key: keyof typeof slugs.pl;
} {
  if (locale !== "pl" && locale !== "en") notFound();
  const key = Object.entries(slugs[locale]).find(
    ([, value]) => value === slug,
  )?.[0] as keyof typeof slugs.pl | undefined;
  if (!key) notFound();
  return { locale, key };
}
const titles = {
  pl: {
    fog: "Mgła w Balicach: loty, widzialność i przygotowanie do podróży",
    methodology: "Skąd bierze się prognoza pogody",
    rights: "Prawa pasażera przy opóźnieniu lub odwołaniu lotu",
    accuracy: "Nasz model mgły: jak działa",
  },
  en: {
    fog: "Fog at Kraków Airport: flights, visibility and travel advice",
    methodology: "Where the weather forecast comes from",
    rights: "Passenger rights for delayed or cancelled flights",
    accuracy: "Our fog model: how it works",
  },
};
export async function generateMetadata({
  params,
}: {
  params: Promise<Params>;
}): Promise<Metadata> {
  const values = await params;
  if (values.locale === "pl" || values.locale === "en") {
    if (`/${values.locale}/${values.slug}` === guidePath(values.locale))
      return seo(
        values.locale,
        values.locale === "pl"
          ? "Poradniki dla pasażerów z Balic"
          : "Kraków Airport passenger guides",
        values.locale === "pl"
          ? "Co zrobić przy mgle, opóźnieniu, odwołaniu lub przekierowaniu lotu. Opieka, reklamacje i prawa pasażera."
          : "What to do during fog, a delay, a cancellation or a diversion. Care, claims and passenger rights.",
        { pl: guidePath("pl"), en: guidePath("en") },
        "guides",
      );
    const info = informationKind(values.locale, values.slug);
    if (info)
      return seo(
        values.locale,
        informationTitle(values.locale, info),
        values.locale === "pl"
          ? "Autor, kontakt i zasady działania KRK.flights."
          : "The author, contact and how KRK.flights operates.",
        {
          pl: `/pl/${informationSlugs.pl[info]}`,
          en: `/en/${informationSlugs.en[info]}`,
        },
      );
    const guide = guideBySlug(values.locale, values.slug);
    if (guide) {
      const metadata = seo(
        values.locale,
        guide.title,
        guide.description,
        { pl: guidePath("pl", guide.id), en: guidePath("en", guide.id) },
        "guides",
      );
      return {
        ...metadata,
        authors: [
          { name: "Mateusz Kozłowski", url: "https://mateuszkozlowski.xyz" },
        ],
        openGraph: {
          ...metadata.openGraph,
          type: "article",
          publishedTime: reviewedAt,
          modifiedTime: reviewedAt,
          authors: ["https://mateuszkozlowski.xyz"],
        },
      };
    }
  }
  const { locale, key } = resolve(values);
  return seo(
    locale,
    titles[locale][key],
    locale === "pl"
      ? "Praktyczne informacje dla podróżujących z Krakowa: źródła danych, niepewność prognozy i następne kroki."
      : "Practical information for Kraków travellers: data sources, forecast uncertainty and next steps.",
    { pl: `/pl/${slugs.pl[key]}`, en: `/en/${slugs.en[key]}` },
  );
}
export default async function Article({ params }: { params: Promise<Params> }) {
  const values = await params;
  if (values.locale === "pl" || values.locale === "en") {
    if (`/${values.locale}/${values.slug}` === guidePath(values.locale))
      return <GuideIndex locale={values.locale} />;
    const info = informationKind(values.locale, values.slug);
    if (info) return <InformationPage locale={values.locale} kind={info} />;
    const guide = guideBySlug(values.locale, values.slug);
    if (guide) return <GuidePage locale={values.locale} guide={guide} />;
  }
  const { locale, key } = resolve(values);
  const pl = locale === "pl";
  const quality = key === "accuracy" ? await getQuality() : null;
  return (
    <article className="article">
      <p className="eyebrow">KRK.FLIGHTS / EPKK</p>
      <h1>{titles[locale][key]}</h1>
      {key === "methodology" && <WeatherMethodology locale={locale} />}
      {key === "accuracy" && quality && (
        <FogModelGuide locale={locale} quality={quality} />
      )}
      <p>
        <Link className="button" href={`/${locale}`}>
          {pl ? "Wróć do prognozy" : "Back to the forecast"}
        </Link>
      </p>
    </article>
  );
}
