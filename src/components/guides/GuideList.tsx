import { TripLink as Link } from "@/components/site/TripLink";
import { guides, guideIds, guidePath, type GuideId } from "@/lib/guides";
import type { Locale } from "@/lib/weather/model";

export function GuideList({
  locale,
  ids = [...guideIds],
  compact = false,
  shortTitles = false,
}: {
  locale: Locale;
  ids?: GuideId[];
  compact?: boolean;
  shortTitles?: boolean;
}) {
  return (
    <ol className={`guide-list${compact ? " guide-list-compact" : ""}`}>
      {ids.map((id, i) => {
        const guide = guides[locale][id];
        return (
          <li key={id}>
            <Link href={guidePath(locale, id)}>
              <span className="guide-number" aria-hidden="true">
                {String(i + 1).padStart(2, "0")}
              </span>
              <span className="guide-list-copy">
                <strong>
                  {compact || shortTitles ? guide.shortTitle : guide.title}
                </strong>
                {!compact && <span>{guide.description}</span>}
              </span>
              <span className="guide-list-end">
                {!compact && <span>{guide.minutes} min</span>}
                <span aria-hidden="true">↗</span>
              </span>
            </Link>
          </li>
        );
      })}
    </ol>
  );
}
