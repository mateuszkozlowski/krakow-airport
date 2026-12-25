# Poradniki i uproszczenie strony

25 grudnia 2026. Pogoda i poradniki zastępują pogodę oraz planer dojazdu. Zakres zaakceptowany przez właściciela obejmuje publiczne wdrożenie, przywrócenie oznaczonego linku AirHelp i usunięcie nieużywanego kodu. Nie zmieniano planów, sekretów ani rozliczeń dostawców.

## Układ i treść

Wybór przylotu/odlotu oraz godziny znajduje się przed osią. Wybrana najbliższa pełna godzina ma od razu widoczne szczegóły. Oś pozwala porównać zmiany, a formularz sprawdzić konkretny czas. Wybrana godzina, dane i źródło są razem. Nie dodano etykiet poziomów ryzyka do godzin ani reklam na wykresie.

Poradniki mają jeden wstęp z odpowiedzią, spis treści, kroki, źródła, autora i datę przeglądu. Sześć tematów w obu językach: mgła, odwołanie, opóźnienie, przekierowanie, posiłki/hotel, odszkodowanie i reklamacja. Istniejące adresy poradnika o mgle i prawach pasażera zachowano. Są też strony autora/kontaktu oraz prywatności. Nie dodano fikcyjnych danych kontaktowych, lotów ani recenzji.

Afiliacja jest oznaczona przy ofercie. Link pochodzi z historii `aae873c^:src/components/PassengerRights.tsx` i zachowuje identyfikatory `krkflights` / `2f59c947`. Sprawdzono przekierowanie do `airhelp.pl`; aktywność umowy i naliczenie prowizji nie są zweryfikowane. Oferta podaje standardową opłatę 35% i dodatkową opłatę prawną do łącznych 50%, odsyła do bieżących warunków i wskazuje możliwość bezpośredniej reklamacji bez prowizji.

Źródła redakcyjne: [Your Europe](https://europa.eu/youreurope/citizens/travel/passenger-rights/air/index_pl.htm), [rozporządzenie 261/2004](https://eur-lex.europa.eu/legal-content/PL/TXT/?uri=CELEX:32004R0261), [ULC](https://pasazerlotniczy.ulc.gov.pl/prawa-pasazera), [AirHelp](https://www.airhelp.pl/nasze-oplaty/) i [PAŻP](https://www.pansa.pl/nowy-ils-w-krakowie-uzyskal-dopuszczenie-do-pracy-operacyjnej/). Przy różnych ścieżkach opóźnienia/odwołania zachowano osobne przesłanki. Teksty nie obiecują wypłaty za samą mgłę.

## Research w Google Chrome

Sprawdzono bieżącą produkcję i publiczne strony Yr, CARROT, Weather on the Way oraz Flighty w Google Chrome 159.0.8154.112. Wnioski: wspólne godziny i wartości, proste zadanie z podaną godziną, oddzielenie zmierzonej pogody od rzeczywistego statusu lotu, oszczędne użycie szkła. Nie kopiowano cudzych ekranów, ikon i tekstów do produktu.

Dribbble zwróciło pustą odpowiedź 202, Behance blokadę, a Mobbin nie wyrenderowało biblioteki. Nie używano tych stron jako obejrzanych dowodów. Materiały marketingowe nie dowodzą użyteczności aplikacji. Wzorce wykorzystano jako hipotezę projektową, nie wynik badania pasażerów.

## Porządek w repo

Usunięto kod dojazdu, trasy API, trzy zbiory GTFS, skrypt aktualizacji, cron, testy wycofanego modułu i zależności `fflate` / `gtfs-realtime-bindings`. Dotychczasowe adresy mają przekierowania 307. Usunięto nieużywane grafiki, font mono, log deweloperski, konfigurację nieużywanego generatora komponentów i pliki dawnego hostingu.

Usunięto 17 nieaktualnych notatek z katalogu głównego oraz powielone zrzuty dawnych iteracji. Historyczne recenzje z linkami do obrazów wskazują ich wersję w Git. Zachowano protokoły modelu, wyniki, plik kalibracji, artefakt i testy zgodności. Nie przepisywano historii Git.

## Weryfikacja

Testy obejmują zgodność języków, unikalne ścieżki i sekcje, mapowanie adresów, sitemapy, identyfikator partnera, oznaczenie oferty oraz przekierowania i usunięcie zadania aktualizacji. Pozostają testy parsera pogody, modeli, cache i powiadomień. Liczba testów zmniejsza się po usunięciu osobnego planera, nie wskutek wyłączenia testów pogody.

Kontrola Chrome: PL/EN, 320/390/1440 px, brak poziomego przepełnienia, stała wysokość przy hoverze, szczegóły bez dodatkowego kliknięcia, alternatywny formularz godziny, przełączanie języka, poradniki bez JavaScriptu, oferta partnerska, metadane, sitemap, stare linki i obraz OG. Dowody końcowe: `docs/current-ux/`.

Nie dodano AdSense ani nie składano wniosku za właściciela. Nie deklarujemy akceptacji Google. Nie wywoływano autoryzowanego collectora, nie wysyłano wiadomości ani powiadomień.

## Wybrany kierunek wizualny

Właściciel przekazał referencje Flighty oraz zrzuty przepływu rezerwacji i ikon pogodowych. Po trzech koncepcjach zlecił zachowanie oryginalnego granatu i turkusu, semantycznych kolorów ryzyka oraz dalsze skrócenie tekstów. Końcowy widok usuwa duże pytanie, opis linii, podpis źródła i widoczne etykiety trzech podstawowych pomiarów. Ich nazwy pozostają dostępne dla czytników ekranu. Objaśnienia i źródło są pod ikonami informacji.

Linia przedstawia ocenę utrudnień, a osobny rząd z ikoną oka przedstawia widzialność. To dwie różne wielkości. Stopnie zachowują dokładne granice czasu, możliwe pogorszenie ma przerywany kontur, a braki szary wzór. Kolor i wysokość nie są prawdopodobieństwem odwołania. Nie zmieniono silnika oceny ani progów. Podsumowanie wybranej godziny uwzględnia gorszy wariant i braki danych, żeby alternatywa z mgłą nie pozostawiała uspokajającego komunikatu.

Godziny, ikony i odczyty są wyrównane w tych samych komórkach. Odcinek pierwszej niepełnej godziny pozostaje na osi. Ikony pochodzą z biblioteki Phosphor (MIT), importowane są pojedynczo. Nie kopiowano ikon z niedostępnego pliku Figma Community.

Weryfikacja obejmuje 68 testów oraz Chrome dla żywych danych i osobnych danych demonstracyjnych wszystkich kolorów, wariantu pogorszenia, brakujących godzin i rozdzielenia przylotu/odlotu. Sprawdzane są także pobranie kalendarza, kopiowanie linku, kopiowanie wzoru reklamacji i zamykanie informacji klawiszem Escape. Wniosek po wcześniejszej odmowie AdSense opisuje [przegląd jakości treści](content-quality.md).

Po dodatkowej uwadze właściciela sterowanie mieści się domyślnie w jednym rzędzie. Data jest przyciskiem rozwijającym edytor. Zmiana godziny na osi nadal wymaga jednego kliknięcia, a formularz działa także bez JavaScriptu. Główny widok ma większe odczyty z mniejszymi jednostkami, wyróżnioną godzinę i ikony chmur zgodne ze zgłoszonym zachmurzeniem. Nie pokazujemy słońca na podstawie samej dobrej widzialności.

Ostatnie doprecyzowanie właściciela: kluczowa jest szybka odpowiedź, czy warunki pozwolą na lot. Nad osią pokazujemy więc jedną krótką, kolorową ocenę wybranego czasu. To ocena warunków, nie potwierdzenie operacyjne rejsu. Referencje Airly, Yuka, Buienalarm i ograniczenia ponownego sprawdzenia Mobbin opisano w [porównaniu wzorców](design-benchmarks.md).

Kontrola po ostatniej iteracji potwierdziła wysokość sterowania 50 px dla PL i EN przy 320 oraz 390 px. Poprawiono też przepełnienie edytora daty w angielskiej wersji 320 px. Odczyty przy krawędziach osi są ukrywane w całości, żeby nie pokazywać urwanego numeru lub jednostki. Ikona oka nie zasłania pierwszej wartości.

## Końcowy przegląd czterech perspektyw

Po uwagach do desktopu i małego telefonu przebudowano wspólną kompozycję, zachowano czas podróży przez poradniki, dodano widoczną obsługę błędów i zakresu prognozy oraz tło bieżących warunków lotniska, niezależne od wybranego czasu prognozy. Mobilne sterowanie ma teraz 48 px, desktopowe 50 px. Wyniki i granice kontroli opisuje [przegląd czterech perspektyw](qa-consortium.md), a szczegóły treści i Google [audyt poradników](guides-seo-audit.md).

## Nowa kompozycja po referencjach pogodowych

Dalsza iteracja zastąpiła poprzednią warstwę CSS: osobny desktop Space Grotesk, pełniejsze sceny dnia/nocy/mgły/śniegu i jedna szklana powierzchnia z większymi odstępami. Wybór czasu pokazuje teraz godzinę. Poprawiono też mobilną ścieżkę do możliwej poprawy i oficjalnej tablicy oraz zmniejszono dodatkowy wiersz RVR. Aktualne wyniki trzech przebiegów: [nowa warstwa wizualna](visual-refresh.md). Wcześniejsze wymiary i obrazy w tym dokumencie opisują poprzednie wdrożenia.
