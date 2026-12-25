export const consentStorageKey = "krk-analytics-consent-v1";
export const consentLifetime = 180 * 24 * 60 * 60 * 1000;

export type AnalyticsChoice = boolean | null;

export function storedAnalyticsChoice(
  value: string | null,
  now: number,
): AnalyticsChoice {
  if (value === null || !Number.isFinite(now)) return null;
  try {
    const data: unknown = JSON.parse(value);
    if (!data || typeof data !== "object") return null;
    const choice = data as Record<string, unknown>;
    if (
      choice.version !== 1 ||
      typeof choice.analytics !== "boolean" ||
      typeof choice.updatedAt !== "number" ||
      !Number.isFinite(choice.updatedAt) ||
      choice.updatedAt > now ||
      now - choice.updatedAt >= consentLifetime
    )
      return null;
    return choice.analytics;
  } catch {
    return null;
  }
}

export function vendorAnalyticsChoice(value: unknown): AnalyticsChoice {
  if (!value || typeof value !== "object") return null;
  const consent = value as Record<string, unknown>;
  if (
    consent.isUserActionCompleted !== true ||
    !consent.categories ||
    typeof consent.categories !== "object"
  )
    return null;
  const analytics = (consent.categories as Record<string, unknown>).analytics;
  return typeof analytics === "boolean" ? analytics : null;
}

export function analyticsChoice(
  local: string | null,
  vendor: unknown,
  now: number,
): AnalyticsChoice {
  // A newer local refusal must not be replaced by an old vendor acceptance.
  // An expired or malformed local record requires another explicit choice.
  return local === null
    ? vendorAnalyticsChoice(vendor)
    : storedAnalyticsChoice(local, now);
}

export function analyticsCookie(name: string) {
  return /^(_ga(?:_|$)|_gid$|_gat(?:_|$))/.test(name);
}

export function cookieDomains(hostname: string) {
  const parts = hostname.split(".");
  const domains = [""];
  for (let index = 0; index < parts.length - 1; index++) {
    const domain = parts.slice(index).join(".");
    domains.push(domain, `.${domain}`);
  }
  return domains;
}
