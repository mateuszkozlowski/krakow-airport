/* An optional invitation; no tracking or analytics. */
(() => {
  const ua = navigator.userAgent;
  if (/iPhone|iPad|iPod/i.test(ua) || (/Macintosh/i.test(ua) && navigator.maxTouchPoints > 1)) return;

  const consentKey = 'krk-analytics-consent-v2';
  const dismissKey = 'krk-android-test-invite-dismissed';
  const day = 86400000;
  const pl = document.documentElement.lang !== 'en';
  let dismissed = false;

  function hasConsentChoice() {
    try {
      const choice = JSON.parse(localStorage.getItem(consentKey) || 'null');
      return choice?.version === 1 && typeof choice.analytics === 'boolean' &&
        Number.isFinite(choice.updatedAt) && choice.updatedAt <= Date.now() &&
        Date.now() - choice.updatedAt < 180 * day;
    } catch { return false; }
  }
  function recentlyDismissed() {
    try {
      const value = Number(localStorage.getItem(dismissKey));
      return Number.isFinite(value) && value > 0 && Date.now() - value < 30 * day;
    } catch { return true; }
  }
  function blocked() {
    return document.hidden || !hasConsentChoice() || !!document.querySelector('.preview-consent, .apka-c, dialog[open]');
  }
  function show() {
    if (dismissed || recentlyDismissed()) return;
    if (blocked()) return wait();
    const card = document.createElement('aside');
    card.className = 'tester-invite';
    card.setAttribute('aria-labelledby', 'tester-invite-title');
    const copy = pl
      ? { title: 'Pomóż mi przetestować apkę', text: 'Masz Androida? Dołącz do testów KRK.flights w Google Play.', steps: ['Dołącz do grupy testerów', 'Zapisz się do testu', 'Pobierz aplikację'], later: 'Nie teraz', close: 'Zamknij zaproszenie', image: 'telefon.webp' }
      : { title: 'Help me test the app', text: 'Have an Android phone? Join the KRK.flights test on Google Play.', steps: ['Join the testers group', 'Join the test', 'Download the app'], later: 'Not now', close: 'Close invitation', image: 'telefon-en.webp' };
    const urls = ['https://groups.google.com/g/krk-flights-tester', 'https://play.google.com/apps/testing/flights.krk.app', 'https://play.google.com/store/apps/details?id=flights.krk.app'];
    card.innerHTML = `<button type="button" class="tester-invite-close" aria-label="${copy.close}">×</button><div class="tester-invite-head"><div><h2 id="tester-invite-title">${copy.title}</h2><p>${copy.text}</p></div><img src="/claude-preview/aplikacja/${copy.image}" width="660" height="1247" alt="" aria-hidden="true"></div><ol>${copy.steps.map((step, i) => `<li><a href="${urls[i]}" target="_blank" rel="noopener noreferrer"><span class="tester-invite-number">${i + 1}</span><span>${step}</span><span aria-hidden="true">↗</span></a></li>`).join('')}</ol><button type="button" class="tester-invite-later">${copy.later}</button>`;
    function close() {
      dismissed = true;
      try { localStorage.setItem(dismissKey, String(Date.now())); } catch {}
      card.remove();
    }
    card.querySelector('.tester-invite-close').addEventListener('click', close);
    card.querySelector('.tester-invite-later').addEventListener('click', close);
    card.addEventListener('keydown', (event) => { if (event.key === 'Escape') close(); });
    document.body.append(card);
  }
  function wait() {
    if (dismissed || recentlyDismissed()) return;
    if (blocked()) return setTimeout(wait, 2000);
    setTimeout(show, 12000);
  }
  wait();
})();
