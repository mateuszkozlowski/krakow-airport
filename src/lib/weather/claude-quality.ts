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
        : "The test is just starting. I am waiting for paired forecasts and observations."
      : pl
        ? `Porównałem ${model.samples} ${forecastWord(model.samples)} z późniejszymi pomiarami. Widzialność poniżej 550 m wystąpiła ${model.positiveReadings} ${model.positiveReadings === 1 ? "raz" : "razy"}.`
        : `I compared ${model.samples} forecasts with later measurements. Visibility was below 550 m on ${model.positiveReadings} occasions.`;
  const caution = pl
    ? "Do oceny potrzeba niezależnych przypadków mgły z różnych pór roku."
    : "Evaluation requires independent fog events across different seasons.";
  const table =
    shadow.available && model.samples >= 30
      ? `<div class="tb"><table class="m"><thead><tr><th scope="col">${pl ? "Prognoza" : "Forecast"}</th><th scope="col">${pl ? "Błąd" : "Error"}</th><th scope="col">${pl ? "Fałszywe alarmy" : "False alarms"}</th><th scope="col">${pl ? "Pominięcia" : "Misses"}</th></tr></thead><tbody>${(
          ["model", "taf", "persistence"] as const
        )
          .map((key, i) => {
            const row = shadow.paired[key],
              names = pl
                ? ["Model mgły", "Synoptyk", "Bez zmian pogody"]
                : ["Fog model", "Airport forecaster", "No change in weather"];
            return `<tr><th scope="row">${names[i]}</th><td><span>${row.brier == null ? "—" : new Intl.NumberFormat(pl ? "pl-PL" : "en-GB", { minimumFractionDigits: 4, maximumFractionDigits: 4 }).format(row.brier)}</span></td><td><span>${row.falseAlarms}</span></td><td><span>${row.misses}</span></td></tr>`;
          })
          .join("")}</tbody></table></div>`
      : "";
  const date = new Intl.DateTimeFormat(pl ? "pl-PL" : "en-GB", {
    timeZone: "Europe/Warsaw",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date(now));
  const explanation = pl
    ? `Stan na ${date}. Błąd to wskaźnik Briera. Alarm liczę od 30% szans na widzialność poniżej 550 m. Pomijam przypadki, w których synoptyk zapowiadał zmianę bez podania prawdopodobieństwa.`
    : `As of ${date}. Error is the Brier score. An alarm means at least a 30% chance of visibility below 550 m. Cases without a stated probability are excluded.`;
  const resultId = pl ? "wyniki" : "results";
  let html = template.replace(
    new RegExp(`<section id="${resultId}">[\\s\\S]*?<\\/section>`),
    `<section id="${resultId}"><h2>${heading}</h2><p>${summary}</p><p>${caution}</p>${table}<p>${explanation}</p></section>`,
  );
  const forecasterId = pl ? "synoptyk" : "forecaster",
    forecasterTitle = pl
      ? "Jak sprawdza się prognoza lotniskowa?"
      : "How good is the airport forecast?";
  const forecaster = !quality.available
    ? pl
      ? "Historia tej oceny jest chwilowo niedostępna."
      : "Evaluation history is temporarily unavailable."
    : pl
      ? `Osobno sprawdzam prognozę widzialności poniżej 1000 m. Porównałem ${quality.matched} ${forecastWord(quality.matched)} z pomiarami. W ${quality.scored} ${quality.scored === 1 ? "przypadku" : "przypadkach"} podano liczbowe prawdopodobieństwo.`
      : `I separately evaluate visibility below 1,000 m. ${quality.matched} forecasts were compared with observations; ${quality.scored} included a numeric probability.`;
  html = html.replace(
    new RegExp(`<section id="${forecasterId}">[\\s\\S]*?<\\/section>`),
    `<section id="${forecasterId}"><h2>${forecasterTitle}</h2><p>${forecaster}</p></section>`,
  );
  return html;
}
