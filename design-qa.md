# Kontrola projektu KRK.flights

final result: passed

25 grudnia 2026. [Aktualne decyzje projektu i interakcji](docs/open-weather-and-native-ux.md) zastępują starszy opis dużej wspólnej karty. [Przegląd treści pod AdSense](docs/adsense-readiness.md) rozdziela sprawdzalne elementy witryny od decyzji Google.

## Zmiany po przeglądach

Zdjęcie bieżącej pogody stanowi otwarte tło, z długim przejściem do granatu. Oś kończy się przed odczytami, bez wspólnej ramy i bocznych cieni. Lokalizacja, pomiar, kontrolki i wykres mają wspólną prowadnicę. Data i godzina są w jednym wierszu; kontrolki mają po 52 px. Zniknęły powtórzone dane, dekoracyjne linie i akordeony.

Bieżący raport otwiera dolną szufladę na telefonie i prawy panel na desktopie. Godzina, pomoc, źródła i przypomnienie używają natywnych popoverów. Przegląd zamknął problem szerokości dialogu, przepełnienia panelu przy niskim oknie i kolejności zwalniania przewijania. Gest, Escape, zamknięcie i powrót fokusu zachowują działanie. Kopiowanie linku i reklamacji nie przesuwa treści.

Belka „Co zrobić?” pojawia się przy trudnych warunkach dla wybranego lotu, bieżącego pomiaru lub najbliższych sześciu godzin. Wymaga aktualnego źródła i oceny co najmniej 3; nie traktuje samej widzialności jako dowodu mgły ani pogody jako statusu lotu. Test obejmuje też trwającą już trudną prognozę bez pomiaru METAR.

Poradniki zachowują pełną treść, źródła, autora i datę. Indeks grupuje sześć tematów według sytuacji pasażera. Desktop ma boczny spis treści, telefon krótki poziomy pasek sekcji. Linki zachowują wybrany czas i kierunek; canonical i schema pozostają czyste. Kontakt i prywatność zawierają rzeczywisty adres autora.

## Weryfikacja

107 testów przechodzi, w tym 17 nowych przypadków kontekstowego poradnika i sześć współdzielonej blokady przewijania. ESLint i produkcyjny build sprawdzają kod oraz typy.

Chrome 159 sprawdził wszystkie 24 adresy sitemap przy 320, 390 i 1440 px, łącznie 72 widoki. Statusy, pojedyncze H1, canonical, wzajemne hreflang, cele popoverów, treść i geometria przechodzą bez błędów przeglądarki, poziomego przepełnienia i akordeonów. Dwanaście wersji poradników zachowuje treść w HTML i dane strukturalne.

Macierz 40 widoków łączy dzień, noc, mgłę i śnieg ze wszystkimi pięcioma ocenami. Rzeczywisty kontrast pod dużym kolorowym komunikatem wyniósł co najmniej 3,78:1, a małą nawigacją 5,08:1. Osiem końcowych widoków po korekcie tła belki potwierdziło minimum 7,03:1 dla jej treści i 9,35:1 dla odnośnika. Lokalizacja i pomiar mają różnicę środka 0 px oraz zgodne lewe prowadnice. Oś zachowuje szerokości okresów, szare braki i przerywane możliwe pogorszenie. Hover nie zmienia jej wysokości.

132 dodatkowe sprawdzenia belki w PL/EN przy 320, 390 i 1440 px potwierdzają dobór poradnika, brak komunikatu przy łagodnych i starych danych, wygaśnięcie źródła, zachowanie kontekstu po powrocie oraz stałą wysokość wykresu. Osobne zadania obejmują gest dotykowy, jego anulowanie, fokus, Escape, blokadę i przywracanie przewijania, formularz czasu bez JavaScriptu, rzeczywisty plik ICS, schowek oraz przejście pogoda → poradnik → pogoda. Dodatkowe przypadki źródeł sprawdzają neutralne tło po wygaśnięciu i jego niezależność od przyszłego wyboru. Nie wykonywano zapisów powiadomień.

Niewielki zestaw bieżących dowodów jest w `docs/current-ux/`; pełne obrazy, raporty Chrome i dowód publikacji w `/workspace/output/krk-open/`. Scenariusze pogodowe są demonstracyjne i trafiają wyłącznie do odizolowanej przeglądarki. Testy telefonu w Chrome nie zastępują fizycznego iPhone'a ani pełnego audytu WCAG. Akceptację AdSense potwierdza Google. Nie zmieniono taryf dostawców, modelu pogodowego ani konfiguracji kont.
