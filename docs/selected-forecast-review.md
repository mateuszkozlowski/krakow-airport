# Wybrana godzina, bieżący pomiar i warianty

Aktualny domyślny widok opisuje bieżące warunki: [Teraz i wybrana godzina](current-and-selected-weather.md). Poniższy opis podsumowania doby dotyczy poprzedniej iteracji.

26 grudnia 2026. Uzupełnienie po ponownym przeglądzie z właścicielem.

## Decyzje

Bieżący pomiar pozostaje osobnym wejściem „Teraz”, z własnym czasem obserwacji. Tło nadal opisuje bieżącą pogodę. Wybór godziny zmienia prognozę i szczegóły pod osią, a nie pomiar. Domyślna etykieta mówi wprost, że duży komunikat dotyczy najtrudniejszego okresu w ciągu 24 godzin. Po wyborze etykieta zaczyna się od „Prognoza”; osobny skrót maksimum podaje zakres 48 godzin.

Usunięto z wybranej godziny przyciski przypomnienia/kalendarza i kopiowania linku, ich stan oraz zarezerwowaną kolumnę. Adres nadal zapamiętuje godzinę i kierunek. Istniejące API powiadomień i ustawienia dostawców nie były zmieniane.

Zamiast listy wszystkich zmian pod podstawowymi odczytami jest jeden główny wariant. Wybiera go najwyższa znana ocena dla przylotu lub odlotu; przy remisie zachowana jest kolejność źródła. Wszystkie wartości i prawdopodobieństwo pochodzą z tego samego scenariusza. Równie istotne niezależne zagrożenia i nieznane warianty pozostają jawne. Pełne warianty są pod istniejącym przyciskiem informacji. Prawdopodobieństwo podaje też krótka przyczyna nad osią, gdy to wariant podnosi ocenę.

Przykład właściciela: podstawowo 7 km i wiatr 7 km/h; osobno „Okresowe pogorszenie · 30% szans”, 500 m i chmury na 30 m. BECMG 4,5 km/152 m oraz TEMPO 1,2 km/91 m nie są scalane w sztuczny scenariusz ani usuwane z informacji o danych.

## Błąd aktualności

Przegląd odtworzył błąd po przekroczeniu 30 minut od pobrania TAF-u: nagłówek przechodził w brak oceny, lecz oś zachowywała kolor, stare odczyty i wariant. Wspólna bramka aktualności sanitizuje teraz również oś, miniaturę i pomocnicze wskazanie poprawy. Zachowuje granice czasu i luki; nieznane dane nie stają się dobrą pogodą. Wygasła wybrana godzina ma taki sam kontrakt jak podgląd linku.

## Co jest modelem

Publiczna ocena nadal wynika z reguł pogodowych dla TAF-u i uzupełnienia Open-Meteo. Wyuczony klasyfikator widzialności działa osobno jako test porównawczy; nie został włączony do ostrzeżeń. Zgodność implementacji z regułami nie jest walidacją prawdopodobieństwa opóźnienia lub odwołania. Nie zmieniano progów ani nie dopasowywano modelu do pojedynczej prognozy.

## Sprawdzenie

168 testów obejmuje wcześniejsze zachowanie oraz wybór jednego scenariusza i starzenie źródeł. Niezależny przegląd odtworzył 166 publicznych ocen bez różnicy wobec reguł oraz 310 kombinacji zgodności prezentacji. To dowód zgodności implementacji, nie skuteczności prognoz lotniczych. Przegląd interakcji opiera się na świeżych zrzutach z Chrome i testach zadaniowych, bez badania z pasażerami. Dowody przed zmianą: `/workspace/output/krk-context-review/` i `/workspace/output/krk-model-audit/`. Wyniki poprawionej wersji i publikacji: `/workspace/output/krk-context-review/implementation/`.

Pozostaje drobny błąd walidacji ręcznie zmienionego adresu: nieistniejący dzień w zapisie UTC może zostać znormalizowany przez Date.parse. Zwykły formularz czasu lokalnego odrzuca błędne daty. Nie deklarujemy idealnego UI ani pełnej poprawności na podstawie tych kontroli.

## Uzupełnienie po drugim audycie Claude’a

Załączony prototyp oceniono osobno od uwag o działającej stronie. Potwierdzone problemy otrzymały wąskie poprawki:

- Wariant o tej samej ocenie, ale istotnie gorszej widzialności, pułapie, składowych wiatru lub porównywalnym RVR, nadal może być głównym wariantem. Dzięki temu 100 m nie znika tylko dlatego, że 500 m ma już najwyższy poziom przylotu.
- Przy remisie najwyższych ocen okno z gorszą prognozą podstawową ma pierwszeństwo. Podane prawdopodobieństwa rozstrzygają dopiero porównywalne warianty; niepodane wartości nie stają się 100%.
- Oś oznacza przejście z TAF-u na model i wprost podaje zasięg prognozy lotniskowej. Koniec ostrzeżenia na tej granicy nie jest ogłaszany jako poprawa. Przycisk poprawy nadal wymaga dwóch godzin TAF-u.
- Przy przylocie brak pułapu z modelu nie pozwala wydać korzystnej oceny. Znane zagrożenia pozostają ostrzeżeniami, a pole chmur mówi „Brak danych”. To kwalifikacja brakujących informacji, bez nowych progów opartych na ensemble.
- Angielski korzystny komunikat odpowiada polskiemu znaczeniu.

Nie włączono progu 40/51, symulacji długości widocznego pasa, nowego sposobu ważenia PROB30 ani prognoz odwołania/przekierowania. Widzialność ogólna nie jest RVR. Źródłowe BR nie jest usuwane automatycznie tylko dlatego, że inna grupa podaje 9999; niejednoznaczność źródła wymaga odrębnego rozwiązania.

185 testów obejmuje oba uzupełnienia. Załączony audyt i jego cztery stany prototypu sprawdzono lokalnie bez zewnętrznych żądań. Dowody i końcowa publikacja: `/workspace/output/krk-claude-audit/`.
