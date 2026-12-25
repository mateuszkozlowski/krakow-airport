# Nowa warstwa wizualna i trzy przebiegi QA

25 grudnia 2026. Właściciel poprosił o wyraźne tła dnia, nocy, mgły i śniegu, więcej przestrzeni, osobną kompozycję desktopu, trzy przebiegi QA i osiem rzeczywistych zrzutów. Referencje z rozmowy obejmowały Flighty, kompozycję lotniczą z dużym kodem lotniska oraz aplikacje pogodowe z pełnym tłem i szkłem.

## Decyzje produktowe

Główne zadanie to sprawdzić warunki dla godziny swojego przylotu lub odlotu. Największą informacją pozostaje krótka ocena warunków. Jedna szklana powierzchnia zawiera oś, odczyty wybranej godziny i dalsze działania. Nie dodano kolejnych formularzy, siatki kart, prognozy na dziesięć dni, wymyślonego statusu rejsu ani procentów odwołania.

Desktop ma własną skalę Space Grotesk, większą odpowiedź, duży spokojny kod KRK i poziomy pas wybranego czasu oraz pomiarów. Na telefonie pozostaje Geist i pionowa kolejność z trzema pomiarami obok siebie. Odstępy dostosowują się również do wysokości ekranu. Na bardzo małym telefonie część danych i dodatkowych działań wymaga przewinięcia; nie zmniejszamy całego interfejsu, aby zmieścić każdy element w 640 pikselach wysokości. Pomiar nadal pojawia się bezpośrednio pod osią, bez otwierania kolejnego widoku.

Przycisk edycji czasu pokazuje godzinę i ikonę zegara. Datę widać przy ocenie, a pełna data i godzina pozostają nazwą dostępną kontrolki. Wybrana godzina przetrwa poradnik, zmianę języka i powrót. Dla trudnych warunków istniejąca prognoza poprawy jest krótkim działaniem, które wybiera odpowiedni okres. Bezpośredni link do oficjalnej tablicy odpowiada wybranemu przylotowi lub odlotowi i poprzedza opcjonalne narzędzia w mobilnej kolejności dokumentu. Duże powtórzenie RVR zastąpił dodatkowy wiersz o mniejszej typografii.

## Tła i koszty

Dzień, mgła i śnieg mają osobne oryginalne grafiki w `public/weather/`; noc używa istniejącego `weather-sky.png`. Pora dnia jest wyliczana dla daty wybranej przez pasażera oraz położenia EPKK. Pora roku wpływa na delikatny odcień. Warunki podstawowe okresu wybierają scenę, a brak prognozy nie otrzymuje grafiki udającej pogodę. Grafiki są dekoracyjne, bez wpływu na model lub poziom ryzyka; nie przechwytują kliknięć i są pomijane przez czytniki.

Obrazy dostarcza istniejący optymalizator Next, z wariantami rozdzielczości. Space Grotesk jest hostowany lokalnie i używany na desktopie; oryginalny plik i licencję OFL pobrano z repozytorium Google Fonts. Licencja: `src/app/fonts/SpaceGrotesk-OFL.txt`. Przeglądarka nie pobiera fontu z Google. Nie zmieniono taryf, sekretów, dostawców danych ani rozliczeń. Nie dodano kodu AdSense, pustych miejsc reklamowych ani zgłoszenia do Google.

## Trzy przebiegi

| Przebieg | Sprawdzenie | Wynik i działanie |
| --- | --- | --- |
| 1. Punkt wyjścia | Osiem zrzutów Chrome: cztery sceny, telefon i desktop | Dzień/noc były zbyt podobne, a śnieg wyglądał jak zachmurzenie. Mała typografia desktopu nie wykorzystywała szerokości. Symulacje zadań wskazały zbyt dużą wagę przypomnienia i słaby dostęp do poprawy oraz oficjalnego statusu. |
| 2. Nowa kompozycja | Osiem nowych scen, 48 kombinacji desktopu/języka/warunków oraz osobna kontrola telefonu | Znaleziono dwa P2: objaśnienia były pod sterowaniem, a przy 899×720 wartości kończyły się na y761. Poprawiono konteksty nakładania i rozszerzono wariant dla niższego ekranu. |
| 3. Ponowna kontrola | Osiem końcowych scen, 32 kombinacje desktopu i języków, kontrola telefonu PL/EN, pełne przepływy oraz build | Oba P2 zamknięte. Przy 899×720 trzy główne wartości kończą się na y681, przy 900×720 na y631, przy 1280×560 na y518. Hit test objaśnień trafia w panel, a edytor czasu nadal ma pierwszeństwo. Brak poziomego przepełnienia i błędów JS w sprawdzonym zakresie. |

Trzy persony były symulacjami: osoba lecąca pierwszy raz jutro o 08:15, osoba odbierająca pasażera i powracający użytkownik podczas mgły. Nie rekrutowano ludzi, nie mierzono sukcesu użytkowników i nie przedstawiamy tego jako badania. Dodatkowy research w Chrome objął publiczną stronę Flighty i mapę RainViewer. Mapa bazowa się wyrenderowała, odtwarzania radaru nie potwierdzono. Yr nie otworzyło produktu z powodu błędu certyfikatu. Nie kopiowano zasobów ani nie deklarujemy użycia aplikacji natywnych.

## Sprawdzone zachowania

69 testów, ESLint, TypeScript i produkcyjny build przechodzą. Chrome sprawdził kolory i wysokości ryzyka, gorszy wariant, luki, pustą prognozę, DST, przełączanie przylotu i odlotu, stały układ przy hoverze, kalendarz, kopiowanie linku/reklamacji, formularz bez JavaScriptu, panele i zachowanie wybranego czasu. Rzeczywisty CookieYes pod adresem www działa z przyciskiem ustawień w stopce.

Wszystkie dwanaście wersji poradników ma nadal treść w HTML, autora, datę, źródła, Article/BreadcrumbList, poprawne języki i canonical. Strona indeksu ma CollectionPage/ItemList, a sitemap 24 unikalne adresy. Większe odstępy i typografia poprawiają czytelność istniejących treści. Nie są gwarancją indeksacji lub decyzji AdSense; szczegóły oceny treści są w `guides-seo-audit.md`.

Osiem dużych PNG, galeria i trzy zestawy robocze są poza repo w `/workspace/output/krk-weather-scenes/`. Dane scen są demonstracyjne i podawane tylko odizolowanej przeglądarce; nie trafiają do produkcyjnego API. `docs/current-ux/` zawiera mały aktualny zestaw dowodów. Odczyt publicznego wdrożenia jest zapisywany po publikacji w katalogu wynikowym. Fizycznego iPhone'a i pełnej zgodności WCAG nie potwierdzono tą kontrolą.
