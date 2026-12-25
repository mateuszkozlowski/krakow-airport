import { warsawToUtc } from "./weather/time";

function tripTime(value: string | null): string | null {
  if (!value) return null;
  if (
    /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?Z$/.test(value) &&
    Number.isFinite(Date.parse(value))
  )
    return new Date(value).toISOString();
  try {
    return warsawToUtc(value);
  } catch {
    return null;
  }
}

// Keep a chosen trip through a guide round trip, without storage or external links.
export function withTrip(
  href: string,
  current: Pick<URLSearchParams, "get">,
): string {
  if (!href.startsWith("/") || href.startsWith("//") || href.includes("\\"))
    return href;
  const url = new URL(href, "https://www.krk.flights");
  const at = tripTime(current.get("at"));
  const operation = current.get("operation");
  let changed = false;
  if (at && !url.searchParams.has("at")) {
    url.searchParams.set("at", at);
    changed = true;
  }
  if (
    (operation === "arrival" || operation === "departure") &&
    !url.searchParams.has("operation")
  ) {
    url.searchParams.set("operation", operation);
    changed = true;
  }
  return changed ? `${url.pathname}${url.search}${url.hash}` : href;
}
