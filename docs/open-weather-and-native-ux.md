> Zapis wcześniejszej iteracji. Najnowsze zmiany: [spójność prognozy, oś i zgody](trust-and-timeline-review.md).

# Otwarty widok pogody i interakcje mobilne

25 grudnia 2026. Aktualny kierunek zastępuje dużą wspólną kartę opisaną w starszym `visual-refresh.md`.

## Strona pogody

Zdjęcie bieżącej pogody zajmuje otwarte tło. Długie przejście do granatu chroni odpowiedź, a oś ma własny płaski pas. Nie ma ramy obejmującej wykres i odczyty. Kolor oraz stopniowane wypełnienie nadal opisują ocenę utrudnień, nie procent odwołania konkretnego lotu. Oś zachowuje dokładne długości okresów, szare braki i przerywane możliwe pogorszenie.

Nazwa lotniska i bieżący pomiar mają wspólną wysokość tekstu i środek wiersza. Data i godzina są w jednym wierszu, a obie kontrolki podróży mają 52 px wysokości. Ich lewa krawędź treści odpowiada nawigacji, kontrolkom i osi. Usunięto dekoracyjne obrysy kontrolek, większość siatki godzin i linie między tematami poradników. Oznaczenia fokusu i czytelne tabele pozostają.

Tło nadal pochodzi wyłącznie z aktualnej obserwacji METAR i bieżącej pory dnia. Wybrana przyszła godzina nie zmienia fotografii. Źródło wymaga wieku obserwacji 0–90 minut i pobrania 0–10 minut; nieprawidłowe, przyszłe lub stare dane dają neutralne tło. Model i progi pogody nie zostały zmienione.

Główne odczyty pojawiają się bezpośrednio pod osią. Wysokie lub niepodane chmury i bezwietrzny odczyt nie tworzą dużych liczników. Niskie chmury, widzialność, odczuwalny wiatr, raportowana widzialność pasa i zmienione warianty pozostają dostępne w odpowiednim kontekście. Zniknęły powtórzone oceny bieżące, pełna lista okresów i surowe komunikaty z głównej strony. Strony metodologii i jakości zachowują treść w zwykłych sekcjach.

Przy trudnych warunkach nad osią pojawia się wąska belka z kontekstem czasu i odnośnikiem „Co zrobić?”. Pierwszeństwo ma wybrany lot, następnie aktualny pomiar i najbliższe sześć godzin prognozy, również okres już trwający. Etykieta mgły wymaga zgłoszonego FG/BR; pozostałe zjawiska prowadzą do instrukcji na wypadek opóźnienia, bez stwierdzenia, że lot jest już opóźniony. Nieaktualne źródła, łagodne warunki i brak oceny nie uruchamiają komunikatu. Link zachowuje czas i kierunek podróży.

## Dotyk i desktop

- Bieżący pomiar: natywny `dialog`, wysuwany od dołu na telefonie i z prawej na desktopie. Dane mają czas i stan aktualności; stary raport jest nazwany ostatnim pomiarem. Zamknięcie przywraca fokus i przewijanie.
- Godzina, pomoc, źródła i przypomnienie: natywne popovery. Telefon otrzymuje dolną szufladę, desktop panel przy kontrolce. Gdy żaden bok kontrolki nie mieści panelu, CSS `@position-try` wybiera środek widoku.
- Dotykowy uchwyt odróżnia przesunięcie poziome, krótki ruch, anulowanie i przesunięcie w dół co najmniej 80 px. Zamknięcie przyciskiem i klawiaturą pozostaje dostępne.
- Wspólna, liczona blokada przewijania zabezpiecza kolejność zamykania popovera i otwierania pomiaru. Jest zwalniana także po zmianie strony, usunięciu obserwacji i odmontowaniu komponentu.
- Kopiowanie linku nie przesuwa treści. Udane potwierdzenie znika po czterech sekundach; błąd pozostaje do zmiany kontekstu. Kalendarz i kopiowanie reklamacji zachowują dotychczasową funkcję.

Na stronie nie ma akordeonów. Dane i ustawienia są otwierane na żądanie, bez rozpychania osi i artykułów.

## Poradniki i treść

Strona główna prowadzi do trzech pilnych sytuacji: opóźnienia, odwołania i przekierowania. Indeks zachowuje sześć poradników PL/EN, pogrupowanych po trzy. Kolejność ItemList odpowiada widocznej kolejności tematów. Artykuły zachowują treść, autora, datę, źródła, wzór reklamacji, oznaczenie afiliacji oraz Article/BreadcrumbList.

Desktop ma spokojną kolumnę czytania i boczny spis treści. Na telefonie natywny poziomy pasek sekcji zajmuje około 111 px zamiast 312 px. Samodzielne działania autora, źródeł i kopiowania mają co najmniej 44 px wysokości. Komunikat po kopiowaniu wzoru nie przesuwa artykułu. Wybrany czas i kierunek przechodzą przez nawigację, a canonical i schema pozostają bez parametrów podróży.

Kontakt i prywatność zawierają zweryfikowany `hi@mateuszkozlowski.xyz`, oprócz profilu autora. Nie wysyłano żadnych wiadomości.

## Weryfikacja

107 testów obejmuje dotychczasowy model, parser, czas, źródła, poradniki, sześć przypadków współdzielonej blokady przewijania i 17 przypadków doboru poradnika przy utrudnieniach. ESLint, TypeScript i produkcyjny build przechodzą.

Chrome 159 sprawdził wszystkie 24 adresy sitemap przy 320, 390 i 1440 px: status 200, jedno H1, tytuł, canonical, wzajemne języki, działające cele popoverów, brak akordeonów i poziomego przepełnienia. Osobna macierz łączy wszystkie pięć ocen z czterema bieżącymi scenami w dwóch rozmiarach. Pomiar rzeczywistych pikseli pod tekstem dał minimum 3,78:1 dla dużego komunikatu i 5,08:1 dla małej nawigacji. Wiersz lokalizacji ma zerową różnicę środka i lewej krawędzi względem wspólnych prowadnic. Kontrole dotyku objęły anulowanie i zamykanie gestem, fokus, Escape, przewijanie, formularz czasu bez JavaScriptu, rzeczywisty plik ICS i schowek. Nie wykonywano zapisów powiadomień.

Pełne obrazy i raporty: `/workspace/output/krk-open/`. Niewielki zestaw bieżących dowodów: `docs/current-ux/`. Dane pogodowych scen są demonstracyjne, podane tylko odizolowanej przeglądarce. Nie są prognozą na widoczne daty. Testy Chrome z dotykiem i rozmiarami telefonu nie oznaczają fizycznego testu iPhone'a ani pełnego audytu WCAG.
