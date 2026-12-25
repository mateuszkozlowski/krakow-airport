# Kontrola projektu KRK.flights

final result: passed

25 grudnia 2026. Przebudowa warstwy wizualnej po nowych referencjach właściciela: osobna typografia i kompozycja desktopu, więcej przestrzeni, jedno szkło z osią i wybranymi pomiarami, pełniejsze tło zależne od daty i warunków.

## Trzy przebiegi

1. **Punkt wyjścia: do poprawy.** Osiem rzeczywistych zrzutów wykazało słabe rozróżnienie dnia, nocy i śniegu oraz zbyt małą typografię desktopu. Przeprowadzono trzy jawnie symulowane zadania pasażerów.
2. **Nowa kompozycja: dwa P2.** Przy 899×720 wartości wychodziły pod pierwszy ekran, a objaśnienia na telefonie chowały się pod sterowaniem. Oba problemy poprawiono.
3. **Ponowna kontrola: zaliczona.** Osiem scen i 32 kombinacje desktopowe PL/EN, osobna kontrola mobilna i przepływy. Brak pozostałych P0/P1/P2 w sprawdzonym zakresie. Opis i granice: [pełna recenzja](docs/visual-refresh.md).

## Wizualnie

Desktop 1440×900 ma duży wynik Space Grotesk, kontekst wybranego czasu, dyskretne KRK, szeroką oś i poziomy pas danych. W niższych widokach skala jest mniejsza: przy 899×720 wartości kończą się na y681, przy 900×720 na y631, a przy 1280×560 na y518. Na telefonie 390×844 zachowano czytelną skalę Geist i większe odstępy; główne wartości zajmują y≈691–784 zależnie od stanu. Na 320×640 część odczytu może wymagać krótkiego przewinięcia. Nie dodaje to kliknięcia ani osobnego ekranu.

Dzień, noc, mgła i śnieg mają wyraźnie różne dekoracje. Granat i cztery semantyczne kolory ryzyka pozostają czytelne na spokojnej powierzchni. Przerwy są szare, możliwe pogorszenie przerywane, a godziny i widzialność mają te same komórki czasu. Brak danych nie staje się dobrą pogodą. Tło nie zmienia wysokości i nie reaguje na sam hover.

Pomiary są bezpośrednio pod osią. RVR ma mały dodatkowy wiersz. Przycisk zegara pokazuje godzinę, pełna data jest przy ocenie i w nazwie dostępnej. Dalsza ścieżka prowadzi do możliwej poprawy i oficjalnej tablicy lotniska, potem opcjonalnych narzędzi. Panele mieszczą się w ekranie, otwierają nad właściwą zawartością i zamykają dotykiem poza nimi lub Escape.

## Sprawdzenia

69 testów, lint, TypeScript i build przechodzą. Chrome 159 potwierdził obie wersje językowe, widoki 320–1440 px, wartości bez urwanych jednostek, brak poziomego przepełnienia, stabilny hover, klawiaturę, DST, luki, pusty stan, udostępnianie, kalendarz i kopiowanie wzoru reklamacji. Poradnik i zmiana języka zachowują wybrany czas; canonical i schema pozostają bez jego parametrów. Treść poradników i formularz działają także bez JavaScriptu. CookieYes zweryfikowano z działającym panelem www.

Aktualne dowody: `docs/current-ux/`. Osiem pełnych zrzutów, galeria i dowód publikacji: `/workspace/output/krk-weather-scenes/`. Scenariusze są testowe, wprowadzone tylko do przeglądarki. Nie są prognozą pogody na wskazane daty. Starsze przeglądy i ich kompozycje pozostają w historii Git.

Test w mobilnym rozmiarze Chrome nie zastępuje fizycznego telefonu ani badania pasażerów. Nie certyfikuje trafności prognozy, WCAG, indeksacji ani akceptacji AdSense. Nie wysyłano powiadomień push, reklamacji lub zgłoszenia reklamowego.
