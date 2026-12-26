import { notFound } from "next/navigation";
import { getPublicWeather } from "@/lib/weather/public-snapshot";
import { Dashboard } from "@/components/weather/Dashboard";
import { GuideList } from "@/components/guides/GuideList";
import { guidePath } from "@/lib/guides";
import { TripLink as Link } from "@/components/site/TripLink";
import { warsawToUtc } from "@/lib/weather/time";
import {
  weatherShareMetadata,
  weatherWebsiteSchema,
} from "@/lib/weather/share";
export async function generateMetadata({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { locale } = await params;
  if (locale !== "pl" && locale !== "en") notFound();
  return weatherShareMetadata(locale, await searchParams);
}
export default async function WeatherPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { locale } = await params;
  if (locale !== "pl" && locale !== "en") notFound();
  const snapshot = await getPublicWeather();
  const query = await searchParams;
  let at =
    typeof query.at === "string" &&
    /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?Z$/.test(
      query.at,
    ) &&
    Number.isFinite(Date.parse(query.at))
      ? new Date(query.at).toISOString()
      : null;
  if (
    !at &&
    typeof query.at === "string" &&
    /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(query.at)
  ) {
    try {
      at = warsawToUtc(query.at);
    } catch {
      /* A missing or repeated local time cannot select a forecast. */
    }
  }
  const operation = query.operation === "departure" ? "departure" : "arrival";
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(weatherWebsiteSchema()).replace(
            /</g,
            "\\u003c",
          ),
        }}
      />
      <Dashboard
        key={`${locale}:${at ?? ""}`}
        initial={snapshot}
        locale={locale}
        initialTrip={{ at, operation }}
      />
      <section className="home-guides" aria-labelledby="home-guides-title">
        <div className="home-guides-heading">
          <h2 id="home-guides-title">
            {locale === "pl" ? "Gdy lot się zmienia" : "When plans change"}
          </h2>
          <Link href={guidePath(locale)}>
            {locale === "pl" ? "Wszystkie poradniki" : "All guides"} →
          </Link>
        </div>
        <GuideList locale={locale} ids={["delay", "cancelled", "diverted"]} />
      </section>
    </>
  );
}
