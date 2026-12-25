> Historyczny zapis poprzedniej kompozycji. Aktualny kierunek: [otwarty widok i natywne interakcje](open-weather-and-native-ux.md).

# Nowa warstwa wizualna i trzy przebiegi QA

25 grudnia 2026. Właściciel poprosił o wyraźne tła dnia, nocy, mgły i śniegu, więcej przestrzeni, osobną kompozycję desktopu, trzy przebiegi QA i osiem rzeczywistych zrzutów. Referencje z rozmowy obejmowały Flighty, kompozycję lotniczą z dużym kodem lotniska oraz aplikacje pogodowe z pełnym tłem i szkłem.

## Decyzje produktowe

Główne zadanie to sprawdzić warunki dla godziny swojego przylotu lub odlotu. Największą informacją pozostaje krótka ocena warunków. Jedna szklana powierzchnia zawiera oś, odczyty wybranej godziny i dalsze działania. Nie dodano kolejnych formularzy, siatki kart, prognozy na dziesięć dni, wymyślonego statusu rejsu ani procentów odwołania.

Desktop ma własną skalę Space Grotesk, większą odpowiedź i poziomy pas wybranego czasu oraz pomiarów. Na telefonie pozostaje Geist i pionowa kolejność z trzema pomiarami obok siebie. Odstępy dostosowują się również do wysokości ekranu. Na bardzo małym telefonie część danych i dodatkowych działań wymaga przewinięcia; nie zmniejszamy całego interfejsu, aby zmieścić każdy element w 640 pikselach wysokości. Pomiar nadal pojawia się bezpośrednio pod osią, bez otwierania kolejnego widoku.

Przycisk edycji czasu pokazuje godzinę i ikonę zegara. Datę widać przy ocenie, a pełna data i godzina pozostają nazwą dostępną kontrolki. Wybrana godzina przetrwa poradnik, zmianę języka i powrót. Dla trudnych warunków istniejąca prognoza poprawy jest krótkim działaniem, które wybiera odpowiedni okres. Bezpośredni link do oficjalnej tablicy odpowiada wybranemu przylotowi lub odlotowi i poprzedza opcjonalne narzędzia w mobilnej kolejności dokumentu. Duże powtórzenie RVR zastąpił dodatkowy wiersz o mniejszej typografii.

## Tła i koszty

Dzień, noc, mgła i śnieg mają osobne oryginalne grafiki `public/weather/sky-*.png`, bez namalowanych bocznych winiet. Tło zawsze korzysta z bieżącej obserwacji lotniska, niezależnie od wybranej godziny, kierunku i prognozy. Wymaga świeżego METAR-u: obserwacji nie starszej niż 90 minut i odczytu źródła nie starszego niż 10 minut; odrzuca daty przyszłe i nieprawidłowe. Zegar jest sprawdzany co minutę, po odświeżeniu i powrocie do karty. Pora dnia i roku wynikają z bieżącego czasu oraz położenia EPKK. Bez wiarygodnej obserwacji scena pozostaje neutralna. Sama widzialność, wiatr i CAVOK nie tworzą mgły ani słonecznego nieba. Grafiki są dekoracyjne, bez wpływu na model lub poziom ryzyka; nie przechwytują kliknięć i są pomijane przez czytniki.

Obrazy dostarcza istniejący optymalizator Next, z wariantami rozdzielczości. Space Grotesk jest hostowany lokalnie i używany na desktopie; oryginalny plik i licencję OFL pobrano z repozytorium Google Fonts. Licencja: `src/app/fonts/SpaceGrotesk-OFL.txt`. Przeglądarka nie pobiera fontu z Google. Nie zmieniono taryf, sekretów, dostawców danych ani rozliczeń. Nie dodano kodu AdSense, pustych miejsc reklamowych ani zgłoszenia do Google.

## Dopracowanie po decyzji właściciela

Tło pokazuje zawsze bieżące warunki. Wybrany przyszły czas zmienia ocenę i odczyty, a nie obraz lotniska. Usunięto dekoracyjne KRK, zewnętrzny cień powierzchni i boczne gradienty. Grafiki również nie mają już namalowanych ciemnych boków. Panorama obejmuje całą szerokość okna, w tym desktop 1920 px. Płaskie granatowe podłoże nagłówka zachowuje kontrast małych linków na jasnych chmurach.

Porównano oś o dokładnych przedziałach, równe kafelki godzin i listę zdarzeń. [Discovery i kryteria zadań](timeline-design.md) opisują źródła, ograniczenia i trzy symulowane persony. Zostaje oś: zachowuje krótkie zmiany oraz czas ich trwania. Mocniejszy 3-pikselowy brzeg i jednolite 28% wypełnienie pokazują narastanie obszaru. Nie dodano domyślnej legendy, nowych etykiet poziomów ani sztucznej krzywej prawdopodobieństwa. Możliwe pogorszenie pozostaje pustym przerywanym konturem.

Trzy rundy uproszczeń:

1. **Znaczenie i źródła:** wyłącznie bieżący METAR do tła; osobny zegar z wygaszaniem nieaktualnego obrazu; usunięcie KRK, bocznych winiet i cieni. Porównanie trzech wariantów osi.
2. **Odczyt i działania:** wyraźniejsza bryła ryzyka; wyszukiwanie dwugodzinnej poprawy po wybranym locie, również gdy obecnie pogoda jest dobra; pominięcie niezmienionych pomiarów w krótkim wariancie okresowym; po wpisaniu godziny główna odpowiedź pozostaje widoczna.
3. **Kontrola kompozycji:** w Chrome wykryto i poprawiono dodatkowy rząd przycisku powrotu po przewinięciu, za wąską otwartą pomoc oraz kontrast nawigacji na jasnym tle. Powrót ma ikonę zawracania, edycja zachowuje zegar. Otwarta pomoc zajmuje pełną szerokość, zamknięty nagłówek pozostaje kompaktowy.

Końcowa kontrola: 84 testy, ESLint, TypeScript i build przechodzą. Chrome 159 sprawdził PL/EN w szerokościach 320–1920 px, w tym 12 kombinacji dla narastania ryzyka i własności tła. Osiem scen dnia, nocy, mgły i śniegu ma końcowe zrzuty. Osobny przegląd mobilny zamknął problem szerokości pomocy i potwierdził stabilność przewijania oraz widoczność odpowiedzi po wpisaniu godziny.

Pomiar kontrastu sąsiadującego tła wykazał 1,55:1 dla pomarańczowego komunikatu na śniegu i 2,84:1 dla różowego na mgle. Równomierna granatowa warstwa zwiększyła minima w badanych regionach do 3,51:1 i 4,62:1; dzienny turkus uzyskał 6,36:1. Zachowano kolory i grafikę, bez bocznych winiet. Jest to celowana kontrola dużych komunikatów, nie certyfikat WCAG.

Weryfikacja tła uwzględnia świeżą aktualizację METAR-u, sześć przypadków brakujących/nieaktualnych/przyszłych danych i powrót do karty po wygaśnięciu źródła. Scena nie przejmuje warunków z prognozy ani oceny ryzyka. Warstwa wizualna nie zmienia parsera, progów operacyjnych ani modelu badawczego.

## Poprzednia przebudowa: trzy przebiegi

| Przebieg | Sprawdzenie | Wynik i działanie |
| --- | --- | --- |
| 1. Punkt wyjścia | Osiem zrzutów Chrome: cztery sceny, telefon i desktop | Dzień/noc były zbyt podobne, a śnieg wyglądał jak zachmurzenie. Mała typografia desktopu nie wykorzystywała szerokości. Symulacje zadań wskazały zbyt dużą wagę przypomnienia i słaby dostęp do poprawy oraz oficjalnego statusu. |
| 2. Nowa kompozycja | Osiem nowych scen, 48 kombinacji desktopu/języka/warunków oraz osobna kontrola telefonu | Znaleziono dwa P2: objaśnienia były pod sterowaniem, a przy 899×720 wartości kończyły się na y761. Poprawiono konteksty nakładania i rozszerzono wariant dla niższego ekranu. |
| 3. Ponowna kontrola | Osiem końcowych scen, 32 kombinacje desktopu i języków, kontrola telefonu PL/EN, pełne przepływy oraz build | Oba P2 zamknięte. Przy 899×720 trzy główne wartości kończą się na y681, przy 900×720 na y631, przy 1280×560 na y518. Hit test objaśnień trafia w panel, a edytor czasu nadal ma pierwszeństwo. Brak poziomego przepełnienia i błędów JS w sprawdzonym zakresie. |

Trzy persony były symulacjami: osoba lecąca pierwszy raz jutro o 08:15, osoba odbierająca pasażera i powracający użytkownik podczas mgły. Nie rekrutowano ludzi, nie mierzono sukcesu użytkowników i nie przedstawiamy tego jako badania. Dodatkowy research w Chrome objął publiczną stronę Flighty i mapę RainViewer. Mapa bazowa się wyrenderowała, odtwarzania radaru nie potwierdzono. Yr nie otworzyło produktu z powodu błędu certyfikatu. Nie kopiowano zasobów ani nie deklarujemy użycia aplikacji natywnych.

## Sprawdzone zachowania

Poprzednią przebudowę sprawdzono 69 testami, ESLint, TypeScript i produkcyjnym buildem. Chrome sprawdził kolory i wysokości ryzyka, gorszy wariant, luki, pustą prognozę, DST, przełączanie przylotu i odlotu, stały układ przy hoverze, kalendarz, kopiowanie linku/reklamacji, formularz bez JavaScriptu, panele i zachowanie wybranego czasu. Rzeczywisty CookieYes pod adresem www działa z przyciskiem ustawień w stopce.

Wszystkie dwanaście wersji poradników ma nadal treść w HTML, autora, datę, źródła, Article/BreadcrumbList, poprawne języki i canonical. Strona indeksu ma CollectionPage/ItemList, a sitemap 24 unikalne adresy. Większe odstępy i typografia poprawiają czytelność istniejących treści. Nie są gwarancją indeksacji lub decyzji AdSense; szczegóły oceny treści są w `guides-seo-audit.md`.

Osiem dużych PNG, galeria i zestawy robocze poprzedniej przebudowy są poza repo w `/workspace/output/krk-weather-scenes/`; aktualne uproszczenia i scenariusz narastania ryzyka są w `/workspace/output/krk-simplifications/`. Dane scen są demonstracyjne i podawane tylko odizolowanej przeglądarce; nie trafiają do produkcyjnego API. `docs/current-ux/` zawiera mały aktualny zestaw dowodów. Odczyt publicznego wdrożenia jest zapisywany po publikacji w katalogu wynikowym. Fizycznego iPhone'a i pełnej zgodności WCAG nie potwierdzono tą kontrolą.
