import type { Locale } from "./model";
import type { getQuality } from "./history";

// The visual template contains a historic example. Replace its scores with the
// live evaluation so an attractive page can never publish invented results.
export function applyLiveQuality(
  template: string,
  locale: Locale,
  quality: Awaited<ReturnType<typeof getQuality>>,
  now = Date.now(),
) {
  const pl = locale === "pl",
    shadow = quality.shadow,
    model = shadow.paired.model;
  const forecastWord = (n: number) => {
    const form = new Intl.PluralRules("pl").select(n);
    return form === "one"
      ? "prognozę"
      : form === "few"
        ? "prognozy"
        : "prognoz";
  };
  const heading = pl ? "Jak wypada na razie?" : "How is it doing so far?";
  const summary = !shadow.available
    ? pl
      ? "Historia testu jest chwilowo niedostępna."
      : "The test history is temporarily unavailable."
    : model.samples === 0
      ? pl
        ? "Test dopiero się zaczyna. Czekam na wspólne porównania prognoz z pomiarami."
        : "The test is just starting. I am waiting for the first measurements to compare."
      : pl
        ? `Porównałem ${model.samples} ${forecastWord(model.samples)} z późniejszymi pomiarami. Widzialność poniżej 550 m wystąpiła ${model.positiveReadings} ${model.positiveReadings === 1 ? "raz" : "razy"}.`
        : `I compared ${model.samples} forecasts with later measurements. Visibility was below 550 m ${model.positiveReadings === 1 ? "once" : model.positiveReadings === 2 ? "twice" : `${model.positiveReadings} times`}.`;
  const caution = pl
    ? "Z tych liczb nie da się jeszcze wskazać najlepszej prognozy. Kilka kolejnych pomiarów może opisywać tę samą mgłę. Potrzeba więcej różnych sytuacji, również z innych pór roku."
    : "These numbers can't show yet which forecast is best. Several measurements in a row may describe the same fog. I need more separate events, from other seasons too.";
  const table =
    shadow.available && model.samples >= 30
      ? `<div class="tb"><table class="m"><thead><tr><th scope="col">${pl ? "Prognoza" : "Forecast"}</th><th scope="col">${pl ? "Błąd" : "Error"}</th><th scope="col">${pl ? "Fałszywe alarmy" : "False alarms"}</th><th scope="col">${pl ? "Pominięcia" : "Misses"}</th></tr></thead><tbody>${(
          ["model", "taf", "persistence"] as const
        )
          .map((key, i) => {
            const row = shadow.paired[key],
              names = pl
                ? ["Model widzialności", "TAF (przybliżenie)", "Bez zmian pogody"]
                : ["Visibility model", "TAF (approximation)", "No change in weather"];
            const labels = pl ? ["Błąd", "Fałszywe alarmy", "Pominięcia"] : ["Error", "False alarms", "Misses"];
            return `<tr><th scope="row">${names[i]}</th><td data-l="${labels[0]}"><span>${row.brier == null ? "—" : new Intl.NumberFormat(pl ? "pl-PL" : "en-GB", { minimumFractionDigits: 4, maximumFractionDigits: 4 }).format(row.brier)}</span></td><td data-l="${labels[1]}"><span>${row.falseAlarms}</span></td><td data-l="${labels[2]}"><span>${row.misses}</span></td></tr>`;
          })
          .join("")}</tbody></table></div>`
      : "";
  const chart = shadow.available && model.samples >= 30 &&
    [shadow.paired.model, shadow.paired.taf, shadow.paired.persistence].every((row) => row.brier !== null && Number.isFinite(row.brier))
    ? (() => {
        const rows = [shadow.paired.model, shadow.paired.taf, shadow.paired.persistence];
        const labels = pl ? ["Model widzialności", "TAF (przybliżenie)", "Bez zmian pogody"] : ["Visibility model", "TAF (approximation)", "No change in weather"];
        const max = Math.max(...rows.map((row) => row.brier!), 0.0001);
        const number = new Intl.NumberFormat(pl ? "pl-PL" : "en-GB", { minimumFractionDigits: 4, maximumFractionDigits: 4 });
        return `<figure class="quality-chart"><figcaption>${pl ? "Błąd prognozy · mniej znaczy lepiej" : "Forecast error · lower is better"}</figcaption>${rows.map((row, i) => `<div class="quality-row"><span>${labels[i]}</span><span class="quality-track" aria-hidden="true"><i style="width:${Math.max(1, Math.round(row.brier! / max * 100))}%"></i></span><strong>${number.format(row.brier!)}</strong></div>`).join("")}</figure>`;
      })()
    : "";
  const date = new Intl.DateTimeFormat(pl ? "pl-PL" : "en-GB", {
    timeZone: "Europe/Warsaw",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date(now));
  const explanation = pl
    ? `Stan na ${date}. Błąd to wskaźnik Briera; alarm liczę od 30% szans na widzialność poniżej 550 m. Dla TAF przyjmuję 0% lub 100% dla warunków bazowych, a przy pojedynczej zmianie PROB stosuję podaną wartość. Pomijam niejednoznaczne zmiany. To uproszczenie, nie pełne prawdopodobieństwo określone przez synoptyka.`
    : `As of ${date}. Error is the Brier score; an alarm means at least a 30% chance of visibility below 550 m. For TAF I assign 0% or 100% to prevailing conditions and use the stated probability for a single PROB change. Ambiguous changes are excluded. This is an approximation, not the forecaster’s complete probability assessment.`;
  const resultId = pl ? "wyniki" : "results";
  let html = template.replace(
    new RegExp(`<section id="${resultId}">[\\s\\S]*?<\\/section>`),
    `<section id="${resultId}"><h2>${heading}</h2><p>${summary}</p><p>${caution}</p>${chart}${table}<p>${explanation}</p></section>`,
  );
  html = html.replace("</head>", '<style>@media(min-width:900px){.gd .hero>:not(.cv){width:min(100%,680px);max-width:680px;margin-left:auto;margin-right:auto}.gd .cols{display:block}.gd .cols .toc{position:static;max-width:680px;margin:0 auto}.gd .cols article{max-width:680px;margin-inline:auto}}</style></head>');
  if (chart) html = html.replace("</head>", '<style>article .quality-chart{margin:22px 0;padding:20px 0;border-top:1px solid #d5e8f525;border-bottom:1px solid #d5e8f525}article .quality-chart figcaption{font-size:14px;color:#c4d3e3;margin-bottom:16px}article .quality-row{display:grid;grid-template-columns:180px 1fr auto;align-items:center;gap:14px;margin:12px 0;font-size:15px}article .quality-row strong{font-weight:500;min-width:52px;text-align:right;font-variant-numeric:tabular-nums}article .quality-track{height:6px;border-radius:4px;background:#d5e8f520;overflow:hidden}article .quality-track i{display:block;height:100%;border-radius:4px;background:#7de7d4}@media(max-width:599px){article .quality-row{grid-template-columns:1fr auto;gap:6px 12px}article .quality-track{grid-column:1/-1;grid-row:auto}article .quality-row strong{grid-column:2;grid-row:1}}</style></head>');
  html = html.replace(
    new RegExp(`(<section id="${pl ? "synoptyk" : "forecaster"}"><h2>[^<]*</h2>)[\\s\\S]*?</section>`),
    (_, title: string) => `${title}${forecasterResults(quality, pl, now)}</section>`,
  );
  return html;
}

type Quality = Awaited<ReturnType<typeof getQuality>>;
const day = 24 * 3600_000;

/** Four counts instead of one percentage: calm hours would make almost any forecast look accurate. */
function forecasterResults(q: Quality, pl: boolean, now: number) {
  if (!q.available) return `<p>${pl ? "Historia tej oceny jest chwilowo niedostępna." : "Evaluation history is temporarily unavailable."}</p>`;
  if (!q.scored || !q.since)
    return `<p>${pl ? "Zbieram pierwsze porównania. Wyniki pojawią się tutaj w ciągu kilku godzin." : "I am collecting the first comparisons. Results will appear here within a few hours."}</p>`;
  const date = (value: string | number, options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat(pl ? "pl-PL" : "en-GB", { timeZone: "Europe/Warsaw", ...options }).format(new Date(value));
  const full: Intl.DateTimeFormatOptions = { day: "numeric", month: "long", year: "numeric" };
  const hours = (n: number) => {
    if (!pl) return `${n}&nbsp;${n === 1 ? "hour" : "hours"}`;
    const form = new Intl.PluralRules("pl").select(n);
    return `${n}&nbsp;${form === "one" ? "godzinę" : form === "few" ? "godziny" : "godzin"}`;
  };
  const days = Math.max(1, Math.ceil((now - Date.parse(q.since)) / day));
  const skipped = q.matched - q.scored;
  const counts: [string, number, string, string][] = pl
    ? [
        ["t", q.hits, "Trafione", "zapowiedziana słaba widzialność, i tak było"],
        ["p", q.misses, "Przeoczone", "słaba widzialność bez ostrzeżenia"],
        ["f", q.falseAlarms, "Fałszywe alarmy", "ostrzeżenie, a widzialność była lepsza"],
        ["s", q.correctNegatives, "Spokojne", "bez ostrzeżenia i bez kłopotów"],
      ]
    : [
        ["t", q.hits, "Hits", "poor visibility forecast, and it came"],
        ["p", q.misses, "Misses", "poor visibility with no warning"],
        ["f", q.falseAlarms, "False alarms", "a warning, but visibility was better"],
        ["s", q.correctNegatives, "Calm", "no warning and no trouble"],
      ];
  const notes = [
    !(q.hits + q.misses) &&
      (pl
        ? "W tym czasie widzialność ani razu nie spadła poniżej 1000 m, więc nie wiadomo jeszcze, czy prognoza by to wychwyciła."
        : "Visibility never fell below 1,000 m in this time, so it is not clear yet whether the forecast would have caught it."),
    days < 14 &&
      (pl
        ? `Porównuję od ${date(q.since, full)}. To za krótko, żeby ocenić prognozę.`
        : `I have been comparing since ${date(q.since, full)}. That is too short to judge the forecast.`),
    days >= 14 && (pl ? `Porównuję od ${date(q.since, full)}.` : `I have been comparing since ${date(q.since, full)}.`),
    skipped > 0 &&
      (pl
        ? `Pomijam ${hours(skipped)}, w których prognoza nie dawała jednej liczby do porównania.`
        : `I leave out ${hours(skipped)} when the forecast gave no single figure to compare.`),
  ].filter(Boolean);
  const metres = (n: number) => (n >= 9999 ? (pl ? "ponad 10 km" : "over 10 km") : `${n.toLocaleString(pl ? "pl-PL" : "en-GB")}&nbsp;m`);
  const episodes = q.episodes.map((e) => {
    // Each comparison describes a full hour, so the last one ends an hour later.
    const from = Date.parse(e.from), to = Date.parse(e.to) + 3600_000;
    const clock = (at: number) => date(at, { hour: "numeric", minute: "2-digit" }).replace(/^0(?=\d)/, "");
    const low = e.hits + e.misses;
    const text = !low
      ? pl ? `Fałszywy alarm. Najniższa widzialność to ${metres(e.lowest)}.` : `False alarm. The lowest visibility was ${metres(e.lowest)}.`
      : `${pl ? `Widzialność spadła do ${metres(e.lowest)}.` : `Visibility fell to ${metres(e.lowest)}.`} ${
          !e.misses
            ? pl ? "Prognoza to zapowiedziała." : "The forecast had warned about it."
            : !e.hits
              ? pl ? "Prognoza tego nie zapowiedziała." : "The forecast had not warned about it."
              : pl ? `Prognoza zapowiedziała ${e.hits} z ${low} takich godzin.` : `The forecast had warned about ${e.hits} of ${low} such hours.`
        }`;
    return `<li><time datetime="${e.from}">${date(from, { day: "numeric", month: "long" })}, ${clock(from)}–${clock(to)}</time><span>${text}</span></li>`;
  });
  return `<p>${
    pl
      ? "Sprawdzam, co prognoza mówiła 2–3 godziny wcześniej. Granicą jest widzialność 1000 m. Jedna liczba to jedna godzina."
      : "I check what the forecast said 2–3 hours earlier. The limit is visibility of 1,000 m. Each count is one hour."
  }</p><dl class="qs">${counts.map(([c, n, name, about]) => `<div class="${c}"><dt><b>${name}</b>${about}</dt><dd>${n}</dd></div>`).join("")}</dl><p>${notes.join(" ")}</p>${
    episodes.length ? `<h3>${pl ? "Ostatnie takie godziny" : "Most recent cases"}</h3><ul class="qe">${episodes.join("")}</ul>` : ""
  }`;
}
