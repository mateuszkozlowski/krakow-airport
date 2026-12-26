# Teraz i wybrana godzina

26 grudnia 2026. Domyślny widok opisuje bieżący pomiar na lotnisku. Zastępuje wcześniejsze podsumowanie najtrudniejszej części doby.

- „Teraz” pokazuje bieżącą godzinę w Krakowie. Ocena i odczyty pochodzą wyłącznie z aktualnego METAR-u. Brak dalszego TAF-u albo danych modelowych nie unieważnia tego pomiaru.
- Czas obserwacji jest osobny: „Pomiar z …”. Nie zastępujemy go bieżącą godziną. Nieaktualny lub brakujący raport ma własny komunikat i nie jest zastępowany prognozą.
- Po wyborze godziny etykieta zmienia się na „Prognoza” z datą i godziną. Szczegóły tej prognozy pozostają bezpośrednio pod osią. Tło nadal przedstawia bieżący pomiar.
- „Teraz” ze strzałką powrotu przy nazwie lotniska usuwa wybraną godzinę z adresu, przywraca bieżące odczyty i początek osi. Wybrany przylot/odlot pozostaje zachowany. W bieżącym widoku przycisk z temperaturą otwiera szczegóły pomiaru; nie ma dwóch przycisków „Teraz” o różnych funkcjach naraz.
- Najtrudniejszy przyszły okres jest drugorzędnym skrótem, a nie główną oceną wejścia. Koniec TAF-u nie jest ogłaszany jako koniec utrudnień. Informacja o przejściu na model pojawia się przy widocznym modelowym fragmencie osi.

Skrócono etykiety i informację o źródle. Oś jest nazwana „Prognoza ryzyka”, żeby jej odczytów nie mylić z pomiarem. Zegar nie jest częścią automatycznie odczytywanego regionu komunikatu.

Weryfikacja obejmuje 193 testy, produkcyjny build i Chrome w PL/EN przy 375 i 1440 px: bieżący pomiar sprzed 20 minut, różne warunki prognozy na 19:00 i 03:00, powrót, zachowanie kierunku, adresu, czasu obserwacji i bieżącego tła. Osobno sprawdzono brak TAF-u, stare/brakujące/future-dated pomiary i granice aktualności. To testy automatyczne i przegląd ekspercki, bez badania z rzeczywistymi pasażerami. Nie zmieniono progów ryzyka, modelu uczonego ani taryf dostawców.

Dowody i końcowe zrzuty: `/workspace/output/krk-current-mode/`. Końcowy commit i wynik publikacji zapisano w `release.json` w tym folderze.
