"use client";
import { TripLink as Link } from "@/components/site/TripLink";
import { usePathname } from "next/navigation";
import { guideIdFromSlug, guidePath } from "@/lib/guide-paths";
import type { Locale } from "@/lib/weather/model";

export function SiteNavigation({ locale }: { locale: Locale }) {
  const path = usePathname() ?? `/${locale}`;
  const isGuide =
    path === guidePath(locale) || !!guideIdFromSlug(locale, path.split("/")[2]);
  return (
    <nav
      className="site-sections"
      aria-label={locale === "pl" ? "Na stronie" : "On this site"}
    >
      <Link
        href={`/${locale}`}
        aria-current={path === `/${locale}` ? "page" : undefined}
      >
        {locale === "pl" ? "Pogoda" : "Weather"}
      </Link>
      <Link
        href={guidePath(locale)}
        aria-current={isGuide ? "page" : undefined}
      >
        {locale === "pl" ? "Poradniki" : "Guides"}
      </Link>
    </nav>
  );
}
