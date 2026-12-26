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
    ? "Wynik jest wstępny: kolejne pomiary tego samego epizodu nie są niezależne. Do oceny potrzeba wielu różnych przypadków i pór roku."
    : "These results are preliminary: consecutive readings from the same episode are not independent. Evaluation requires many distinct events across different seasons.";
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
  html = html.replace(/<title>[^<]*<\/title>/, pl
    ? '<title>Model widzialności w Balicach. Jak sprawdza się prognoza? | KRK.flights</title>'
    : '<title>Kraków Airport visibility model. How is the forecast doing? | KRK.flights</title>')
    .replace(/<meta name="description" content="[^"]*"/, pl
      ? '<meta name="description" content="Jak sprawdzam model widzialności w Balicach i porównuję go z prognozą lotniskową oraz późniejszymi pomiarami."'
      : '<meta name="description" content="How the Kraków Airport visibility model compares with the airport forecast and later measurements."')
    .replace(/<h1>[\s\S]*?<\/h1>/, pl
      ? '<h1>Model widzialności w Balicach. Co już o nim wiadomo?</h1>'
      : '<h1>Kraków Airport visibility model. What do we know so far?</h1>')
    .replace(/<p class="lead">[\s\S]*?<\/p>/, pl
      ? '<p class="lead">Sprawdzam model, który przewiduje spadek widzialności poniżej 550 m. Słaba widzialność może mieć różne przyczyny. Model nie wpływa jeszcze na ocenę pogody na osi.</p>'
      : '<p class="lead">I am testing a model that predicts visibility below 550 m. Poor visibility can have different causes. The model does not yet affect the weather assessment on the timeline.</p>')
    .replace(/<section id="s0">[\s\S]*?<\/section>/, pl
      ? '<section id="s0"><h2>Co przewiduje?</h2><p>Czy dwie godziny po pomiarze widzialność będzie niższa niż 550 m. Bierze pod uwagę m.in. temperaturę, punkt rosy, wiatr, wcześniejsze pomiary widzialności, zjawiska pogodowe i porę roku.</p></section>'
      : '<section id="s0"><h2>What does it predict?</h2><p>Whether visibility will fall below 550 m two hours after an observation. It uses temperature, dew point, wind, earlier visibility readings, reported weather and the time of year.</p></section>')
    .replace(/<section id="s1">[\s\S]*?<\/section>/, pl
      ? '<section id="s1"><h2>Na czym się uczył?</h2><p>Na 105 029 przykładach z pomiarów w Balicach z lat 2018–2023. Dane z 2024 roku posłużyły do kalibracji przewidywanego prawdopodobieństwa niskiej widzialności.</p><p>Pomiary z samego lotniska pomagają uwzględnić lokalne warunki, które mogą różnić się od warunków w centrum Krakowa.</p></section>'
      : '<section id="s1"><h2>What was it trained on?</h2><p>On 105,029 examples from airport observations in 2018–2023. Data from 2024 was used to calibrate the predicted probability of low visibility.</p><p>Airport observations capture local conditions that may differ from central Kraków.</p></section>');
  html = html.replace("</head>", '<style>@media(min-width:900px){.gd .hero>:not(.cv){width:min(100%,680px);max-width:680px;margin-left:auto;margin-right:auto}.gd .cols{display:block}.gd .cols .toc{position:static;max-width:680px;margin:0 auto}.gd .cols article{max-width:680px;margin-inline:auto}}</style></head>');
  if (chart) html = html.replace("</head>", '<style>article .quality-chart{margin:22px 0;padding:20px 0;border-top:1px solid #d5e8f525;border-bottom:1px solid #d5e8f525}article .quality-chart figcaption{font-size:14px;color:#c4d3e3;margin-bottom:16px}article .quality-row{display:grid;grid-template-columns:180px 1fr auto;align-items:center;gap:14px;margin:12px 0;font-size:15px}article .quality-row strong{font-weight:500;min-width:52px;text-align:right;font-variant-numeric:tabular-nums}article .quality-track{height:6px;border-radius:4px;background:#d5e8f520;overflow:hidden}article .quality-track i{display:block;height:100%;border-radius:4px;background:#7de7d4}@media(max-width:599px){article .quality-row{grid-template-columns:1fr auto;gap:6px 12px}article .quality-track{grid-column:1/-1;grid-row:auto}article .quality-row strong{grid-column:2;grid-row:1}}</style></head>');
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
