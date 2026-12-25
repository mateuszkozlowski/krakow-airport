import {
  analyticsChoice,
  analyticsCookie,
  consentStorageKey,
  cookieDomains,
  type AnalyticsChoice,
} from "@/lib/consent";

type ConsentWindow = Window & {
  getCkyConsent?: () => unknown;
  performBannerAction?: (action: "reject" | "accept_partial") => void;
  gtag?: (...args: unknown[]) => void;
};
type ConsentState = {
  choice: AnalyticsChoice;
  open: boolean;
  initialized: boolean;
};
const initial: ConsentState = { choice: null, open: false, initialized: false };
let state = initial;
let gaId: string | undefined;
let ownRecord: string | null = null;
let synchronizing = false;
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
function readLocal() {
  try {
    return localStorage.getItem(consentStorageKey);
  } catch {
    return ownRecord;
  }
}
function persist(choice: boolean) {
  ownRecord = JSON.stringify({
    version: 1,
    analytics: choice,
    updatedAt: Date.now(),
  });
  try {
    localStorage.setItem(consentStorageKey, ownRecord);
  } catch {
    // Without storage, the explicit choice lasts for this document only.
  }
}
function vendorConsent() {
  try {
    return (window as ConsentWindow).getCkyConsent?.();
  } catch {
    return undefined;
  }
}
function removeAnalyticsCookies() {
  const names = document.cookie
    .split(";")
    .map((cookie) => cookie.trim().split("=")[0])
    .filter(analyticsCookie);
  for (const name of names) {
    for (const domain of cookieDomains(location.hostname)) {
      document.cookie = `${name}=; Max-Age=0; Path=/; SameSite=Lax${domain ? `; Domain=${domain}` : ""}`;
    }
  }
}
function applyTracking(choice: AnalyticsChoice) {
  const allowed = choice === true;
  if (gaId) Object.assign(window, { [`ga-disable-${gaId}`]: !allowed });
  if (!allowed) removeAnalyticsCookies();
  (window as ConsentWindow).gtag?.("consent", "update", {
    analytics_storage: allowed ? "granted" : "denied",
    ad_storage: "denied",
    ad_user_data: "denied",
    ad_personalization: "denied",
  });
}
function updateChoice(choice: AnalyticsChoice, open = choice === null) {
  const revoking = state.choice === true && choice !== true;
  // Disable the running tag before changing UI or invoking the CMP.
  applyTracking(choice);
  publish({ choice, open, initialized: true });
  return revoking;
}
function syncVendor(choice: boolean) {
  const consentWindow = window as ConsentWindow;
  if (!consentWindow.performBannerAction || !consentWindow.getCkyConsent)
    return;
  synchronizing = true;
  try {
    if (!choice) consentWindow.performBannerAction("reject");
    else {
      // These checkbox IDs and accept_partial are the documented Action API.
      // Other existing category choices and the vendor consent ID are retained.
      const analytics = document.getElementById("ckySwitchanalytics");
      if (!(analytics instanceof HTMLInputElement)) return;
      analytics.checked = true;
      consentWindow.performBannerAction("accept_partial");
    }
  } catch {
    // A blocked or unavailable CMP cannot override the local choice.
  } finally {
    synchronizing = false;
  }
}
function restoreFocus() {
  returnFocus?.focus({ preventScroll: true });
  returnFocus = null;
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
  restoreFocus();
}
export function chooseAnalytics(choice: boolean) {
  persist(choice);
  const revoking = updateChoice(choice, false);
  syncVendor(choice);
  restoreFocus();
  // Removing a script cannot unload its timers/history listeners. Reloading
  // after a refusal cancels those too, while preserving the current trip URL.
  if (revoking) location.reload();
}
export function startConsent(measurementId?: string) {
  gaId = measurementId;
  ownRecord = readLocal();
  const initialChoice = analyticsChoice(ownRecord, vendorConsent(), Date.now());
  if (ownRecord === null && initialChoice !== null) persist(initialChoice);
  const revoking = updateChoice(initialChoice);
  if (ownRecord !== null && initialChoice !== null) syncVendor(initialChoice);
  if (revoking) location.reload();

  const onBannerLoad = () => {
    ownRecord = readLocal();
    const choice = analyticsChoice(ownRecord, vendorConsent(), Date.now());
    if (ownRecord === null && choice !== null) persist(choice);
    const revoking = updateChoice(choice);
    if (ownRecord !== null && choice !== null) syncVendor(choice);
    if (revoking) location.reload();
  };
  const onVendorChange = () => {
    if (synchronizing) return;
    const choice = analyticsChoice(null, vendorConsent(), Date.now());
    if (choice !== null) persist(choice);
    const revoking = updateChoice(choice);
    if (revoking) location.reload();
  };
  const onStorage = (event: StorageEvent) => {
    if (event.key !== consentStorageKey && event.key !== null) return;
    ownRecord = readLocal();
    // A cleared preference is unknown, never permission to restart analytics.
    const revoking = updateChoice(
      analyticsChoice(ownRecord ?? "", null, Date.now()),
    );
    if (state.choice !== null) syncVendor(state.choice);
    if (revoking) location.reload();
  };
  document.addEventListener("cookieyes_banner_load", onBannerLoad);
  document.addEventListener("cookieyes_consent_update", onVendorChange);
  window.addEventListener("storage", onStorage);
  return () => {
    document.removeEventListener("cookieyes_banner_load", onBannerLoad);
    document.removeEventListener("cookieyes_consent_update", onVendorChange);
    window.removeEventListener("storage", onStorage);
  };
}
