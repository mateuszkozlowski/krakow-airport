# Kontrola projektu KRK.flights

final result: passed

25 grudnia 2026. Rzeczywisty Google Chrome 159.0.8154.112 i build Next.js w trybie produkcyjnym. Cztery niezależne perspektywy inspirowane Lovable, Revolutem, v0 i Base44: pierwsza recenzja, poprawki, ponowna kontrola. Nie są to recenzje pracowników tych firm. Wyniki: [konsylium UX](docs/qa-consortium.md).

## Porównanie i geometria

Wzorzec pierwszego kierunku: `/workspace/generated_images/exec-42b43d77-d655-4bb9-9a40-fc485fa08885.png`, 852×1846 px. Wspólne porównanie z działającą wersją: `docs/current-ux/comparison.png`; oba obrazy w ramkach 390×844 px, źródło dopasowane proporcjonalnie w Chrome. Obejrzano porównanie i osobne zrzuty w rozmiarze 1:1.

Późniejsze instrukcje właściciela zmieniły kompozycję: krótka odpowiedź, jawna wybrana godzina, małe sterowanie, główna oś, pomiary od razu pod nią i płytkie niebo w tle. Nie dodano dużego bannera, domyślnej legendy, etykiet ryzyka ani siatki kart. Koncepcja jest referencją wizualną, nie wzorcem prawdziwości ilustrowanych danych.

| Rozmiar Chrome | Wykres od y | Koniec wszystkich pomiarów | Wysokość sterowania | Przepełnienie |
| --- | ---: | ---: | ---: | ---: |
| 1280×560 | 212 | 506 | 50 | 0 |
| 1440×720 | 212 | 506 | 50 | 0 |
| 1680×900 | 212 | 506 | 50 | 0 |
| 320×640 | 238 | 563 | 48 | 0 |
| 390×700 | 238 | 563 | 48 | 0 |
| 681×600 | 243 | 567 | 50 | 0 |

Wcześniej pomiary zaczynały się na y718 przy 1280×560 oraz y665 przy 320×640. Teraz mieszczą się w pierwszym ekranie. Przy dwuwierszowej ocenie poważnych utrudnień na telefonie kończą się na y590. Otwarte panele daty i objaśnień sprawdzono dodatkowo przy 681/700/740/899/900 px. Hover ma zerowy wpływ na wysokość.

## Poprawione usterki

- Wybrany kierunek, czas i dzień są przy ocenie; po przewinięciu osi można wrócić do wyboru bez jego zmiany.
- Wyjście poza zakres pokazuje rzeczywisty zakres oraz działanie powrotu. Nieznana prognoza nie ma dekoracji sugerującej pogodę.
- Edytor daty mieści się także tuż powyżej mobilnego breakpointu. Panele zamykają się po kliknięciu poza nimi; Escape przywraca fokus.
- Błąd odświeżania jest widoczny przy bieżącym pomiarze. Nie pozostaje schowany w zamkniętym formularzu daty.
- Ustawienia CookieYes są w stopce. Pływający skrót jest ukrywany tylko po potwierdzeniu, że przycisk zastępczy otwiera panel. Prawdziwy baner i ponowne otwieranie zgód sprawdzono pod adresem www w odizolowanym Chrome.
- Powrót z poradnika, logo i zmiana języka zachowują godzinę i kierunek. Linki przenoszą tylko poprawne parametry podróży; canonical i schema pozostają bez parametrów.

## Pięć obszarów projektu

| Obszar | Wynik |
| --- | --- |
| Typografia | Geist lokalnie, krótka ocena jako najważniejszy tekst, wybrane godziny i liczby z czytelnymi jednostkami. Dłuższe PL/EN zawijają się. |
| Układ | Na desktopie odpowiedź i sterowanie obok siebie, oś przez całą szerokość, pomiary w zwartym pasie bezpośrednio poniżej. Na telefonie ta sama kolejność z mniejszymi odstępami. |
| Kolory | Granat/turkus, cztery semantyczne kolory utrudnień, przerywany gorszy wariant, szare braki. Atmosfera tła nie zmienia kolorów danych. |
| Obrazy i ikony | Phosphor MIT, oryginalne dekoracyjne niebo. Dzień/noc wynikają z wybranej daty i położenia słońca w EPKK, odcień z pory roku, faktura z warunków tego okresu. Brak animacji i wpływu na geometrię. |
| Treść | Jedna odpowiedź dla czasu, bez kodów lotniczych w podstawowym odczycie. Znaczenia ikon są dostępne dotykiem w informacji i dla czytników. Poradniki prowadzą do działań przy konkretnych instrukcjach. |

## Weryfikacja

68 testów, lint, TypeScript i build przechodzą. Chrome potwierdził PL/EN, kolory i wysokości ryzyka, gorszy wariant, braki i pusty stan, DST, przylot/odlot, obsługę klawiatury, udostępnianie, kalendarz, kopiowanie reklamacji, formularz bez JavaScriptu i pełny powrót z poradnika do wybranego czasu.

Każdy z 12 tekstów ma treść serwerową, własne metadane, canonical, alternatywy językowe, autora, datę, źródła oraz Article/BreadcrumbList. Indeks ma CollectionPage/ItemList; sitemap 24 unikalne adresy. Szczegóły: [audyt poradników i AdSense](docs/guides-seo-audit.md). Nie ma potwierdzenia indeksacji ani decyzji AdSense, nie wykonywano zgłoszenia. Nie sprawdzano naliczenia prowizji AirHelp ani nie wysyłano push.

Dowody bieżącego kandydata: `docs/current-ux/`. Końcowy odczyt publicznego wdrożenia jest zapisywany po publikacji poza Git w `/workspace/output/krk-release/`.

Chrome z mobilnymi rozmiarami nie zastępuje fizycznego iPhone'a i badania z pasażerami. Wynik dotyczy sprawdzonego zakresu; nie jest certyfikatem dostępności ani trafności prognozy.
