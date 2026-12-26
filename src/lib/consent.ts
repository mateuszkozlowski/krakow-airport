export const consentStorageKey = "krk-analytics-consent-v2";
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
