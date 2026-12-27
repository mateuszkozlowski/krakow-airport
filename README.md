# KRK.flights

Serwis o pogodzie na lotnisku Kraków-Balice (EPKK). Ocena warunków jest osobna dla przylotów i odlotów. Użytkownik wybiera godzinę podróży; aplikacja nie korzysta z płatnego API rozkładu i nie deklaruje statusu konkretnego lotu.

Poradniki PL/EN obejmują mgłę, opóźnienie, odwołanie, przekierowanie, opiekę i reklamację. Indeks jest pod `/pl/poradniki` i `/en/guides`. Treści mają autora, źródła i datę sprawdzenia. Oznaczone linki AirHelp zachowują identyfikator partnera `krkflights`.

Strona używa METAR/TAF NOAA, prognozy DWD MOSMIX (stacja 12566), ostrzeżeń IMGW-PIB, Open-Meteo jako zapasu oraz opcjonalnego CheckWX. Źródła i sekrety pozostają na serwerze. Strony renderują treść po stronie serwera. Planów dostawców ani ich zmiennych nie zmieniono w ramach prac nad poradnikami; afiliacja wymaga odpowiednich warunków komercyjnego korzystania z usług.

```bash
npm ci
npm run dev
npm test
npm run typecheck
npm run lint
npm run build
npm start
```

- [Uruchomienie, konfiguracja, historia i powiadomienia](DEPLOYMENT.md)
- [Research konkurencji, źródła danych i proponowana nisza](RESEARCH-AND-ROADMAP.md)
- [Wyniki badawczego modelu mgły](docs/model-research-results.md)
- [Niezależny test 2025 i kalibracja](docs/model-holdout-2025.md)
- [20 dodatkowych wariantów i sprawdzenie na 2026](docs/model-iterations-2026.md)
- [Stabilność modelu i przyszłe porównanie z TAF](docs/model-polish-and-shadow.md)
- [Przegląd UX i poprawki timeline](docs/timeline-ux-review.md)
- [Oś z ikonami i graficzną oceną warunków](docs/timeline-icons.md)
- [Mikroklimat Balic: cechy lokalne, wyniki i nowe źródła](docs/local-weather-context.md)
- [Które dodatkowe dane mają sens](docs/additional-weather-data.md)

Główne moduły: `src/lib/weather/parse.ts` (normalizacja i scenariusze), `engine.ts` (wspólna ocena), `service.ts` (źródła serwerowe), `history.ts` / `quality.ts` (pomiar bez odtwarzania prognoz po fakcie). Pobieranie pogody nie publikuje powiadomień; robi to tylko chroniony collector, po odpowiedniej konfiguracji.

Przypomnienie kalendarzowe działa bez kluczy. Web push wymaga Redis, sekretu i regularnego zadania cyklicznego. Model badawczy nie jest podłączony do oceny publicznej. Zestaw testowy obejmuje parser, nakładające się prognozy, wiatr, RVR, zmianę czasu, awarie cache i autoryzację collectora.

Dokumenty poprzedniej implementacji, stare zrzuty i usunięty moduł dojazdu pozostają w historii Git. Aktualne zasady treści, zmian UX i porządkowania repo: [poradniki i uproszczenie strony](docs/guides-and-ux.md).

Zamrożony model 2 h jest gotowy do osobnego pomiaru przez collector: zapisuje przewidywanie dla widzialności <550 m razem z TAF-em i ostatnim pomiarem dla tej samej godziny. Wymaga świeżych danych i historii 24 h. Nie wpływa na oceny ani powiadomienia dla pasażerów. Porównanie pojawia się na stronie jakości po zebraniu wspólnych odczytów.

Kontrola wizualna: [raport](design-qa.md). Referencje i ograniczenia researchu: [wzorce UX](docs/design-benchmarks.md). Po wcześniejszej odmowie AdSense: [jakość treści](docs/content-quality.md).

Aktualny widok: [Teraz i wybrana godzina](docs/current-and-selected-weather.md). Przegląd: [spójność ocen, ciągłość osi i zgody analityczne](docs/trust-and-timeline-review.md). Kompozycja i natywne interakcje: [otwarty widok pogody](docs/open-weather-and-native-ux.md).
