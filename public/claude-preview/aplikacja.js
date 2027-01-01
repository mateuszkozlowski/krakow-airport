/* A short line under the timeline after someone picks the hour of a flight: the Android app,
   or a calendar reminder in Safari on an iPhone. It stays away for 30 days after it was closed. */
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

  const range = document.getElementById("r"), slot = document.getElementById("note"), section = document.querySelector(".apka");
  const pl = document.documentElement.lang !== "en";
  const T = pl
    ? { page: "/pl/aplikacja", label: "Informacja o locie", close: "Zamknij", title: (day, hour) => `Lot ${day} o ${hour}?`, app: "Aplikacja na Androida powiadomi Cię o zmianie prognozy", remind: "Dodaj do kalendarza przypomnienie na dzień wcześniej", event: "Sprawdź pogodę w Balicach" }
    : { page: "/en/android-app", label: "About your flight", close: "Close", title: (day, hour) => `Flight ${day} at ${hour}?`, app: "The Android app tells you when the forecast changes", remind: "Add a calendar reminder for the day before", event: "Check the weather at Kraków Airport" };
  // Only Safari opens a calendar file made by the page. Other iPhone browsers would show a blank tab.
  const safari = ios && /Safari\//.test(navigator.userAgent) && !/CriOS|FxiOS|EdgiOS|OPiOS|GSA\/|DuckDuckGo/.test(navigator.userAgent);
  if (!range || !slot || !section || (ios && !safari)) return;
  const KEY = "krk-app-notice";
  const quiet = () => { try { return Date.now() < Number(localStorage.getItem(KEY) || 0); } catch { return true; } };
  const later = (days) => { try { localStorage.setItem(KEY, String(Date.now() + days * 86400000)); } catch {} };
  if (quiet()) return;

  const flight = () => Date.parse(new URL(location.href).searchParams.get("at") || "");
  /** 19:00 in Kraków on the day before the flight, or null when it is too late for a reminder. */
  function reminderTime(at, now) {
    if (!(at - now >= 86400000)) return null;
    const parts = (time) => Object.fromEntries(new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Warsaw", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", hourCycle: "h23" }).formatToParts(time).map((p) => [p.type, Number(p.value)]));
    const day = parts(at);
    // Kraków is one or two hours ahead of UTC.
    const time = [17, 18].map((hour) => Date.UTC(day.year, day.month - 1, day.day - 1, hour)).find((t) => parts(t).hour === 19);
    return time > now ? time : null;
  }
  function calendarFile(at, time, now) {
    const stamp = (t) => new Date(t).toISOString().replace(/[-:]|\.\d+/g, "");
    const url = new URL(location.pathname, location.origin);
    url.searchParams.set("at", new Date(at).toISOString());
    url.searchParams.set("operation", new URL(location.href).searchParams.get("operation") === "departure" ? "departure" : "arrival");
    return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//KRK.flights//Reminder//PL", "BEGIN:VEVENT", `UID:${at}-${time}@krk.flights`, `DTSTAMP:${stamp(now)}`, `DTSTART:${stamp(time)}`, `DTEND:${stamp(time + 900000)}`, `SUMMARY:${T.event}`, `DESCRIPTION:${url.href}`, `URL:${url.href}`, "BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${T.event}`, "TRIGGER:PT0S", "END:VALARM", "END:VEVENT", "END:VCALENDAR", ""].join("\r\n");
  }

  let box = null, wait = 0;
  // The text follows the chosen hour. Without an hour there is nothing to say.
  function update() {
    const [day, hour] = (range.getAttribute("aria-valuetext") || "").split(", ");
    const ready = Boolean(hour) && range.value !== "0" && (!ios || reminderTime(flight(), Date.now()) !== null);
    if (box && ready) box.querySelector("b").textContent = T.title(day, hour);
    if (box) box.classList.toggle("on", ready);
    return ready;
  }
  function show() {
    // The question about cookies goes first.
    if (box || quiet() || cookieChoice() === null || document.querySelector(".preview-consent") || !update()) return;
    box = document.createElement("aside");
    box.className = "apka-c";
    box.setAttribute("aria-label", T.label);
    const icon = ios ? '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 6h14v14H5zM5 10h14M9 3.500V7M15 3.500V7"/></svg>' : '<svg viewBox="0 0 18 18" aria-hidden="true"><path d="M2 16L16 2M5 2h11v11"/></svg>';
    box.innerHTML = `<div><a${ios ? ' href="#" role="button"' : ` href="${T.page}?z=karta"`}><i>${icon}</i><span><b></b><span>${ios ? T.remind : T.app}</span></span></a><button type="button" aria-label="${T.close}">×</button></div>`;
    box.querySelector("button").onclick = () => {
      later(30);
      observer.disconnect();
      box.classList.remove("on");
      range.focus({ preventScroll: true });
    };
    box.querySelector("a").onclick = (event) => {
      if (!ios) return later(90);
      event.preventDefault();
      const at = flight(), now = Date.now(), time = reminderTime(at, now);
      if (time === null) return update();
      const a = document.createElement("a");
      a.href = `data:text/calendar;charset=utf-8,${encodeURIComponent(calendarFile(at, time, now))}`;
      a.download = "krk-flights.ics";
      document.body.append(a);
      a.click();
      a.remove();
    };
    slot.append(box);
    box.getBoundingClientRect();
    update();
  }
  const observer = new MutationObserver(() => {
    if (box) return update();
    clearTimeout(wait);
    wait = setTimeout(show, 900);
  });
  document.addEventListener("click", (event) => {
    if (event.target.closest(".preview-consent button[data-choice]")) {
      clearTimeout(wait);
      wait = setTimeout(show, 900);
    }
  });
  addEventListener("load", () => setTimeout(() => {
    observer.observe(range, { attributes: true, attributeFilter: ["aria-valuetext"] });
  }, 600));
})();
