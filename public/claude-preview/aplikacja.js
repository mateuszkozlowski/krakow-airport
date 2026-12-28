/* A short notice about the app, shown after someone picks the hour of a flight.
   It never comes back within 90 days after it was closed or used. */
(() => {
  const android = /Android/.test(navigator.userAgent);
  // An iPad introduces itself as a Mac with a touch screen.
  const ios = !android && (/iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1));
  // The app page: a button on Android, a QR code on a computer, and a plain answer on an iPhone.
  if (ios || android) document.documentElement.classList.add(ios ? "ios" : "android");
  const cookieChoice = () => {
    try {
      const saved = JSON.parse(localStorage.getItem("krk-analytics-consent-v2") || "null");
      if (saved?.version === 1 && typeof saved.analytics === "boolean" && Number.isFinite(saved.updatedAt) && saved.updatedAt <= Date.now() && Date.now() - saved.updatedAt < 180 * 86400000) return saved.analytics;
    } catch {}
    return null;
  };
  document.addEventListener("click", (event) => {
    const a = event.target.closest('a[href*="/pl/aplikacja?z="], a[href*="/en/android-app?z="], a[href*="/api/app/pobierz"]');
    if (a && cookieChoice() === true && typeof window.gtag === "function")
      window.gtag("event", a.href.includes("/api/app/pobierz") ? "app_download" : "app_promo_click", { placement: new URL(a.href).searchParams.get("z") });
  });
  // The download remembers which link brought the visitor here.
  const from = new URLSearchParams(location.search).get("z");
  if (from && /^[a-z]{2,10}$/.test(from)) document.querySelectorAll('a[href*="/api/app/pobierz"]').forEach((a) => { a.href = `/api/app/pobierz?z=${from}`; });

  const range = document.getElementById("r"), section = document.querySelector(".apka");
  const pl = document.documentElement.lang !== "en";
  const T = pl
    ? { page: "/pl/aplikacja", qr: "qr", label: "Aplikacja na Androida", alt: "Kod QR do strony aplikacji", more: "Zobacz aplikację", close: "Zamknij", title: (day, hour) => `Lot ${day} o ${hour}?`, wide: "Aplikacja na Androida powiadomi o zmianie prognozy.", phone: "Włącz powiadomienia w aplikacji" }
    : { page: "/en/android-app", qr: "qr-en", label: "Android app", alt: "QR code for the app page", more: "See the app", close: "Close", title: (day, hour) => `Flight ${day} at ${hour}?`, wide: "The Android app alerts you when the forecast changes.", phone: "Turn on alerts in the app" };
  const wide = matchMedia("(min-width:900px)");
  if (!range || !section || ios || (!wide.matches && !android)) return;
  const KEY = "krk-app-notice";
  const quiet = () => { try { return Date.now() < Number(localStorage.getItem(KEY) || 0); } catch { return true; } };
  const later = (days) => { try { localStorage.setItem(KEY, String(Date.now() + days * 86400000)); } catch {} };
  if (quiet()) return;

  let box = null, wait = 0, hide = 0;
  function close(days) {
    later(days);
    clearTimeout(hide);
    observer.disconnect();
    const old = box;
    box.classList.remove("on");
    setTimeout(() => old.remove(), 500);
  }
  function show() {
    if (box || quiet()) return;
    // The question about cookies goes first. While the section is on the screen, the notice would repeat it.
    const seen = section.getBoundingClientRect();
    if (cookieChoice() === null || document.querySelector(".preview-consent") || seen.top < innerHeight * 0.8) return;
    const [day, hour] = (range.getAttribute("aria-valuetext") || "").split(", ");
    if (!hour || range.value === "0") return;
    box = document.createElement("aside");
    box.className = "apka-c";
    box.setAttribute("aria-label", T.label);
    box.innerHTML =
      `<a href="${T.page}?z=karta"><i><svg viewBox="0 0 18 18" aria-hidden="true"><path d="M2 16L16 2M5 2h11v11"/></svg></i><img src="/claude-preview/aplikacja/${T.qr}.svg" width="104" height="104" alt="${T.alt}"><div><b></b><span></span><em>${T.more}</em></div></a><button type="button" aria-label="${T.close}">×</button>`;
    box.querySelector("b").textContent = T.title(day, hour);
    box.querySelector("span").textContent = wide.matches ? T.wide : T.phone;
    box.querySelector("button").onclick = () => close(90);
    box.querySelector("a").onclick = () => later(90);
    document.body.append(box);
    box.getBoundingClientRect();
    box.classList.add("on");
    if (wide.matches) return;
    // On a phone it leaves by itself, like a system notification, or after a swipe up.
    const leave = () => { hide = setTimeout(() => (box.contains(document.activeElement) ? leave() : close(14)), 9000); };
    leave();
    let y = null;
    box.addEventListener("touchstart", (e) => { y = e.touches[0].clientY; }, { passive: true });
    box.addEventListener("touchmove", (e) => { if (y !== null && y - e.touches[0].clientY > 24) { y = null; close(90); } }, { passive: true });
  }
  const observer = new MutationObserver(() => { clearTimeout(wait); wait = setTimeout(show, 1600); });
  document.addEventListener("click", (event) => {
    if (event.target.closest(".preview-consent button[data-choice]")) {
      clearTimeout(wait);
      wait = setTimeout(show, 1600);
    }
  });
  addEventListener("load", () => setTimeout(() => observer.observe(range, { attributes: true, attributeFilter: ["aria-valuetext"] }), 600));
})();
