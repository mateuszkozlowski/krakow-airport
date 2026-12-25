# Kontrola projektu KRK.flights

final result: passed

25 grudnia 2026. Google Chrome 159.0.8154.112, rzeczywisty build Next.js w trybie produkcyjnym na porcie 3040. Kontrola obu języków: 320, 390, 768 i 1440 px; wysokość mobilna 844 px.

## Porównanie

Wzorzec wizualny: `/workspace/generated_images/exec-42b43d77-d655-4bb9-9a40-fc485fa08885.png`, 852 × 1846 px. Implementacja: `docs/current-ux/mobile.png`, 390 × 844 px, deviceScaleFactor 1. Źródło przeskalowano w przeglądarce do ramki 390 × 844 z zachowaniem proporcji. Wspólne porównanie obu obrazów: `docs/current-ux/comparison.png`.

Wzorzec był koncepcją z ilustracyjnymi danymi. Implementacja korzysta z bieżącej prognozy. Ostatnie instrukcje właściciela zastępują część kompozycji: usunięto duże pytanie, podpisy objaśniające linię i źródło, sterowanie skrócono do jednego rzędu, a krótką ocenę przeniesiono nad oś. Różnic ilustracyjnych odczytów nie traktujemy jako pomiaru dokładności modelu.

Obejrzano wspólne porównanie, samodzielny ekran mobilny, angielski desktop i fragment oferty partnerskiej. Przy 390 px tekst i ikony są czytelne w powiększeniu 1:1; dodatkowy wycinek oferty zapisano w `docs/current-ux/partner-mobile.png`. Kolory, błędy danych i różne scenariusze sprawdzono osobno na demonstracyjnych danych wyłącznie w przeglądarce.

## Poprawione problemy

- P2: zbyt rozbudowane sterowanie. Dwa duże rzędy zastąpiła belka o wysokości 50 px. Edytor daty otwiera się pod datą; pogoda dla wybranego czasu pozostaje od razu widoczna.
- P2: ikona oka nachodziła na pierwszy odczyt, a przy krawędzi osi można było zobaczyć fragment liczby bez jednostki. Oddzielono ikonę od tekstu i zastosowano tę samą kontrolę widoczności dla godzin i odczytów. Po poprawce Chrome sprawdza również granice tekstu w przewijanym obszarze.
- P2: angielska wersja edytora daty przy 320 px wychodziła poza ekran. Zmniejszono odstępy i ikonę przełącznika. Dla PL/EN przy 320 i 390 px panel ma 16 px marginesu od ekranu.
- P2: niepotrzebne szczegóły wariantów prognozy spychały główne działanie. Źródło i warianty są pod ikoną informacji.
- P2: pusty wykres tracił powiązany nagłówek dostępności. Pusty stan zachowuje nagłówek i nie pokazuje dobrych warunków ani wymyślonych odczytów.

Dowody po poprawkach: `mobile.png`, `desktop-en.png`, `verification.json`, `interactions.json` i `controls.json` w `docs/current-ux/`.

## Pięć obszarów wierności

| Obszar | Wynik |
| --- | --- |
| Typografia | Lokalny Geist; największa waga dla krótkiej oceny, następnie godziny i liczb. Jednostki są mniejsze. Dłuższe stany EN i PL zawijają się bez utraty treści. |
| Układ i odstępy | Jedna belka sterowania, jedna oś, odczyty bez dodatkowego kliknięcia. Brak siatki kart. Wysokość nie zmienia się przy hoverze. |
| Kolory i tokeny | Granat i turkus zachowano. Turkus, żółty, pomarańczowy i czerwony odpowiadają rosnącym ocenom. Nieznane dane są szare, możliwe pogorszenie ma przerywany kontur. |
| Obrazy i ikony | Ikony Phosphor (MIT), bez skopiowanych zasobów Figma i bez dekoracji udających dane. Oś jest generowana z rzeczywistych granic okresów. |
| Treść | Usunięto zbędne podpisy zgodnie z uwagami właściciela. Dostępne nazwy pomiarów pozostają dla czytników ekranu. Ocena opisuje warunki, bez obietnicy statusu konkretnego rejsu. |

## Funkcjonalność

58 testów przechodzi; lint i build przechodzą. Chrome potwierdził: brak przepełnienia, stałą wysokość przy hoverze, przełączanie przylotu/odlotu, wszystkie kolory, wariant pogorszenia, luki, powtórzoną godzinę czasu zimowego, pustą prognozę, edycję czasu także bez JavaScriptu, pobranie kalendarza, skopiowanie linku i wzoru reklamacji oraz Escape w informacji o źródle.

Wszystkie poradniki PL/EN mają treść w HTML, canonical, alternatywy językowe i źródła. Oferta AirHelp jest oznaczona i podaje koszty oraz samodzielną reklamację. Nie sprawdzano naliczenia prowizji w koncie partnera ani akceptacji AdSense. Nie wysyłano powiadomień push.

## Dalsze drobiazgi

Testy przeglądarkowe używają desktopowego Chrome z rozmiarami mobilnymi. Nie zastępują testu na fizycznym iPhonie ani badania z pasażerami. To pozostaje zakresem dalszej obserwacji po wdrożeniu, bez nierozwiązanych usterek P0/P1/P2 w sprawdzonym zakresie.
