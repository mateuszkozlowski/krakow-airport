# Cztery perspektywy przeglądu UX

Ten przegląd dotyczy wersji `105bb66`. Bieżącą przebudowę i trzy kolejne przebiegi opisuje [nowa warstwa wizualna](visual-refresh.md).

25 grudnia 2026. Cztery niezależne przeglądy agentów, inspirowane wskazanymi przez właściciela produktami. Nie są to recenzje pracowników Lovable, Revoluta, v0 ani Base44. Każdy przegląd obejmował rzeczywisty build w Google Chrome 159, kod i obejrzane zrzuty. Po poprawkach wykonano ponowną kontrolę.

| Perspektywa | Główny problem | Poprawka i wynik ponownego sprawdzenia |
| --- | --- | --- |
| Lovable: kompozycja desktopu | Przy 1280×560 odczyty zaczynały się dopiero na y718 | Odpowiedź i sterowanie obok siebie, mniejszy nagłówek, pełna oś oraz zwarty pas pomiarów pod nią. Wszystkie odczyty mieszczą się na y441–506. Sprawdzono także 1440×720, 1680×900 i stan poważnych utrudnień. |
| Revolut: hierarchia liczb na telefonie | Wynik pod ekranem i przycisk cookies na danych | Nagłówek 56 px, wykres 152 px, pomiary do y563 przy 320×640; do y590 przy dwuwierszowej ocenie poważnych utrudnień. Ponowne otwarcie zgód działa ze stopki; pierwotny baner zgód pozostaje. |
| v0: zachowanie responsywne i klawiatura | Edytor daty wychodził poza ekran przy 681–740 px | Panel wyrównany do prawej. Brak przepełnienia przy 320/681/700/740/899/900/1280 px także po otwarciu paneli. Strzałki przenoszą fokus, Enter wybiera czas; Escape zamyka panel i przywraca fokus. |
| Base44: wykonanie zadania | Niejasny wybrany czas, cichy błąd odświeżania i gubienie wyboru po poradniku | Czas i kierunek przy ocenie, powrót do wyboru po przewinięciu osi, jawny zakres przy braku prognozy, osobny widoczny błąd odświeżania. Przylot jutro o 08:15 przetrwał poradnik, link powrotu, logo i zmianę języka. |

W końcowych kontrolach nie pozostał problem P0/P1/P2 w objętym nimi zakresie. Nie traktujemy tego jako badania z pasażerami ani certyfikacji dostępności. Zgodnie z decyzją właściciela domyślne pomiary mają ikony i jednostki, bez powtarzania podpisów. Ich znaczenia są w dostępnym dotykiem panelu informacji i nazwach dla czytników ekranu.

## Sprawdzenia wspólne

- 68 testów przechodzi. Obejmują także parser, rozdzielenie RVR i widzialności, zamrożony model, luki, scenariusze, DST, zachowanie czasu w linkach i dekoracyjne tło. Lint, TypeScript i produkcyjny build przechodzą.
- Chrome: obie wersje językowe, żywe dane, odrębne dane demonstracyjne wszystkich kolorów i gorszego wariantu, pusty stan, przerwa między okresami, powtórzona godzina zimowa, stały układ przy hoverze, kopiowanie linku/reklamacji, plik kalendarza i formularz bez JavaScriptu.
- Przy wybranym czasie poza zakresem nie ma dekoracji sugerującej pogodę. Widoczny komunikat podaje rzeczywisty zakres osi oraz działanie powrotu.
- Test prawdziwego CookieYes pod adresem www, z kandydatem podanym tylko w odizolowanej przeglądarce: pierwotny baner działa; ustawienia otwierają się ze stopki. Pływający skrót znika dopiero, gdy zastępujący go przycisk rzeczywiście może otworzyć panel.
- Linki wewnętrzne zachowują tylko poprawne `at` i `operation`. Parametry nie trafiają do zewnętrznych źródeł, AirHelp, canonical, Open Graph ani JSON-LD. Nie dodano magazynowania wybranego lotu.

## Tło po nowych referencjach

Właściciel wskazał kompozycję z odpowiedzią po lewej i panelem po prawej, a następnie niebo z mocną typografią. Zachowano tę hierarchię bez zwiększania głównej sekcji. Oryginalna dekoracja chmur jest ukryta przed czytnikami ekranu, nie przechwytuje dotyku i nie zajmuje miejsca w układzie. Sprawdzono zerową zmianę geometrii po jej ukryciu.

Dzień, zmierzch i noc zależą od przybliżonego położenia słońca w EPKK dla wybranego czasu. Odcień uwzględnia porę roku w Krakowie, a faktura zgłoszone warunki podstawowe wybranego okresu. Sama niska widzialność nie staje się oznaczeniem mgły. Nie jest to wejście do modelu ani dodatkowy wskaźnik ryzyka. Nie ma animowanego deszczu czy błysków. Jeden obraz jest dostarczany przez optymalizator Next; badany wariant 1080 px miał 4482 bajty jako WebP.

Dowody: `current-ux/`, `../design-qa.md`. Badanie konkurencyjnej strony: `competitive-review.md`. Gotowość redakcyjna do ponownego zgłoszenia AdSense: `guides-seo-audit.md`.
