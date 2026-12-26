import {
  analyticsCookie,
  consentStorageKey,
  cookieDomains,
  storedAnalyticsChoice,
  type AnalyticsChoice,
} from "@/lib/consent";

type ConsentState = {
  choice: AnalyticsChoice;
  open: boolean;
  initialized: boolean;
  error: boolean;
};
const initial: ConsentState = {
  choice: null,
  open: false,
  initialized: false,
  error: false,
};
let state = initial;
let gaId: string | undefined;
let returnFocus: HTMLElement | null = null;
const listeners = new Set<() => void>();
export const consentSnapshot = () => state;
export const serverConsentSnapshot = () => initial;
export function subscribeConsent(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
function publish(next: ConsentState) {
  state = next;
  listeners.forEach((listener) => listener());
}
function readChoice(): AnalyticsChoice {
  try {
    return storedAnalyticsChoice(
      localStorage.getItem(consentStorageKey),
      Date.now(),
    );
  } catch {
    return null;
  }
}
function applyTracking(choice: AnalyticsChoice) {
  const allowed = choice === true;
  if (gaId) Object.assign(window, { [`ga-disable-${gaId}`]: !allowed });
  if (!allowed) {
    const names = document.cookie
      .split(";")
      .map((c) => c.trim().split("=")[0])
      .filter(analyticsCookie);
    for (const name of names)
      for (const domain of cookieDomains(location.hostname))
        document.cookie = `${name}=; Max-Age=0; Path=/; SameSite=Lax${domain ? `; Domain=${domain}` : ""}`;
  }
  (window as Window & { gtag?: (...args: unknown[]) => void }).gtag?.(
    "consent",
    "update",
    {
      analytics_storage: allowed ? "granted" : "denied",
      ad_storage: "denied",
      ad_user_data: "denied",
      ad_personalization: "denied",
    },
  );
}
function setChoice(
  choice: AnalyticsChoice,
  open = choice === null,
  error = false,
) {
  const revoking = state.choice === true && choice !== true;
  applyTracking(choice);
  publish({ choice, open, initialized: true, error });
  if (revoking) location.reload();
}
export function openCookiePreferences() {
  returnFocus =
    document.activeElement instanceof HTMLElement
      ? document.activeElement
      : null;
  publish({ ...state, open: true });
}
export function closeCookiePreferences() {
  if (state.choice === null) return;
  publish({ ...state, open: false });
  returnFocus?.focus({ preventScroll: true });
  returnFocus = null;
}
export function chooseAnalytics(choice: boolean) {
  try {
    const record = JSON.stringify({
      version: 1,
      analytics: choice,
      updatedAt: Date.now(),
    });
    localStorage.setItem(consentStorageKey, record);
    if (localStorage.getItem(consentStorageKey) !== record)
      throw new Error("Storage unavailable");
  } catch {
    setChoice(null, true, true);
    return;
  }
  setChoice(choice, false);
  returnFocus?.focus({ preventScroll: true });
  returnFocus = null;
}
export function startConsent(measurementId?: string) {
  gaId = measurementId;
  setChoice(readChoice());
  const onStorage = (event: StorageEvent) => {
    if (event.key === consentStorageKey || event.key === null)
      setChoice(readChoice());
  };
  window.addEventListener("storage", onStorage);
  return () => window.removeEventListener("storage", onStorage);
}
