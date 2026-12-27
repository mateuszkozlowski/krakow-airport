/* Statistics start only after a stored, explicit choice. Shared with the main site. */
(() => {
  const script = document.currentScript;
  const enabled = script?.dataset.analytics === "on";
  const gaId = script?.dataset.gaId || "";
  const key = "krk-analytics-consent-v2",
    maxAge = 180 * 86400000;
  const pl = document.documentElement.lang !== "en";
  function readChoice() {
    try {
      const saved = JSON.parse(localStorage.getItem(key) || "null");
      if (
        saved?.version === 1 &&
        typeof saved.analytics === "boolean" &&
        Number.isFinite(saved.updatedAt) &&
        saved.updatedAt <= Date.now() &&
        Date.now() - saved.updatedAt < maxAge
      )
        return saved.analytics;
    } catch {}
    return null;
  }
  let choice = readChoice();
  window.dataLayer = window.dataLayer || [];
  window.gtag =
    window.gtag ||
    function () {
      window.dataLayer.push(arguments);
    };
  if (gaId) window[`ga-disable-${gaId}`] = true;
  window.gtag("consent", "default", {
    analytics_storage: "denied",
    ad_storage: "denied",
    ad_user_data: "denied",
    ad_personalization: "denied",
  });
  function clearCookies() {
    const names = document.cookie
      .split(";")
      .map((c) => c.trim().split("=")[0])
      .filter((name) => /^(_ga(?:_|$)|_gid$|_gat(?:_|$))/.test(name));
    const pieces = location.hostname.split("."),
      domains = [""];
    for (let i = 0; i < pieces.length - 1; i++) {
      const d = pieces.slice(i).join(".");
      domains.push(d, `.${d}`);
    }
    for (const name of names)
      for (const domain of domains)
        document.cookie = `${name}=; Max-Age=0; Path=/; SameSite=Lax${domain ? `; Domain=${domain}` : ""}`;
  }
  function addScript(src, attributes = {}) {
    if (document.querySelector(`script[src="${src}"]`)) return;
    const s = document.createElement("script");
    s.src = src;
    s.defer = true;
    Object.assign(s.dataset, attributes);
    document.head.append(s);
  }
  function startAnalytics() {
    if (!enabled || choice !== true) return;
    if (gaId) {
      window[`ga-disable-${gaId}`] = false;
      window.gtag("consent", "update", {
        analytics_storage: "granted",
        ad_storage: "denied",
        ad_user_data: "denied",
        ad_personalization: "denied",
      });
      addScript(
        `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(gaId)}`,
      );
      window.gtag("js", new Date());
      window.gtag("config", gaId);
    }
    window.va =
      window.va ||
      function (...args) {
        (window.vaq = window.vaq || []).push(args);
      };
    window.si =
      window.si ||
      function (...args) {
        (window.siq = window.siq || []).push(args);
      };
    window.va("beforeSend", (event) => (choice === true ? event : null));
    window.si("beforeSend", (event) => (choice === true ? event : null));
    addScript("/_vercel/insights/script.js", {
      sdkn: "@vercel/analytics/next",
      sdkv: "1.4.1",
    });
    addScript("/_vercel/speed-insights/script.js", {
      sdkn: "@vercel/speed-insights/next",
      sdkv: "1.1.0",
      route: location.pathname,
    });
  }
  if (choice === true) startAnalytics();
  else clearCookies();
  window.addEventListener("storage", (event) => {
    if (event.key !== key && event.key !== null) return;
    const prior = choice;
    choice = readChoice();
    if (prior === true && choice !== true) {
      clearCookies();
      location.reload();
    } else if (choice === true && prior !== true) location.reload();
  });
  document.addEventListener("click", (event) => {
    const a = event.target.closest('a[href*="airhelp.com"], a[href*="airhelp.pl"][rel~="sponsored"]');
    if (a && enabled && choice === true && gaId)
      window.gtag("event", "affiliate_click", {
        partner: "airhelp",
        placement: location.pathname,
      });
  });
  // Shown at once, always in the bottom right corner.
  let box = null, opener = null;
  function close() {
    box?.remove();
    box = null;
    opener?.focus({ preventScroll: true });
    opener = null;
  }
  function showPreferences(from) {
    if (from) opener = from;
    if (!box) build();
    if (from) box.querySelector("button[data-choice]").focus({ preventScroll: true });
  }
  function build() {
    box = document.createElement("section");
    box.setAttribute("role", "region");
    box.setAttribute("aria-labelledby", "preview-consent-title");
    box.className = "preview-consent";
    const title =
      choice === null
        ? pl
          ? "Pliki cookie"
          : "Cookies"
        : choice
          ? pl
            ? "Statystyki są włączone"
            : "Analytics is on"
          : pl
            ? "Statystyki są wyłączone"
            : "Analytics is off";
    box.innerHTML =
      `<h2 id="preview-consent-title">${title}</h2>` +
      (pl
        ? '<p>Czy mogę zbierać statystyki odwiedzin w Google Analytics i Vercel? <a href="/pl/prywatnosc#cookies">Prywatność</a></p><div><button type="button" data-choice="false">Nie zgadzam się</button><button type="button" data-choice="true">Zgadzam się</button></div><p role="status"></p>'
        : '<p>May I collect visit statistics with Google Analytics and Vercel? <a href="/en/privacy#cookies">Privacy</a></p><div><button type="button" data-choice="false">Do not agree</button><button type="button" data-choice="true">I agree</button></div><p role="status"></p>') +
      (choice === null
        ? ""
        : `<button type="button" class="preview-consent-close" aria-label="${pl ? "Zamknij ustawienia cookies" : "Close cookie settings"}">×</button>`);
    if (choice !== null)
      box
        .querySelector(`[data-choice="${choice}"]`)
        .setAttribute("aria-pressed", "true");
    box.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && choice !== null) close();
    });
    box.addEventListener("click", (event) => {
      if (event.target.closest(".preview-consent-close")) return close();
      const button = event.target.closest("button[data-choice]");
      if (!button) return;
      try {
        const value = JSON.stringify({
          version: 1,
          analytics: button.dataset.choice === "true",
          updatedAt: Date.now(),
        });
        localStorage.setItem(key, value);
        if (localStorage.getItem(key) !== value) throw new Error();
        const previous = choice;
        choice = button.dataset.choice === "true";
        if (previous === true && !choice) {
          if (gaId) window[`ga-disable-${gaId}`] = true;
          window.gtag("consent", "update", {
            analytics_storage: "denied",
            ad_storage: "denied",
            ad_user_data: "denied",
            ad_personalization: "denied",
          });
          clearCookies();
          location.reload();
          return;
        }
        if (choice && previous !== true) startAnalytics();
        else if (!choice) clearCookies();
        close();
      } catch {
        box.querySelector("[role=status]").textContent = pl
          ? "Nie udało się zapisać wyboru. Statystyki pozostają wyłączone."
          : "Could not save your choice. Analytics remains off.";
      }
    });
    document.body.append(box);
  }
  document.addEventListener("click", (event) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.button) return;
    const from = event.target.closest(
      '[data-cookie-settings], footer a[href$="#cookies"]',
    );
    if (!from) return;
    event.preventDefault();
    showPreferences(from);
  });
  if (choice === null) showPreferences();
})();
