# Kontrola projektu KRK.flights

final result: passed

25/26 grudnia 2026. [Aktualne decyzje i zakres](docs/trust-and-timeline-review.md), [udostępnianie i infrastruktura](docs/share-and-infrastructure.md).

## Spójność i odczyt

Nagłówek, dostępne opisy, wybrany znacznik i podgląd linku używają `flightOutlook`. Podstawa i możliwe pogorszenie pozostają różnymi danymi: pełny pas oraz kolorowy, półprzezroczysty obszar z przerywanym obrysem. Podsumowanie przed wyborem obejmuje najbliższe 24 godziny i nie przypisuje lotu. Wybrana godzina i powód są widoczne przy komunikacie; „Co zrobić?” ma stałe miejsce. Miniatura przewija 48 godzin bez wybierania podróży.

Wspólna ścieżka SVG ma połączone narożniki. Kontrola 17 widoków obejmowała częściowe okresy, luki, nieznane dane, zmiany wariantów, DPR 1,25/2 i powiększenie ścieżki 125%. Różnica linii i wypełnienia wyniosła 0 px. Cztery osobne widoki potwierdziły rzeczywiste 15-minutowe granice opisów widzialności. Warianty nie tworzą pionowych kresek na każdej godzinie. Czternaście końcowych prób suwaka przy 375/390 px potwierdziło dokładne oba końce przewijania przez Home/End, mysz i dotyk, zachowanie wyboru oraz właściwą datę w tym samym wierszu.

30 symulowanych zadań, pięć scenariuszy w PL/EN przy 375/390/1440 px, przeszło bez błędów przeglądarki i zapisów powiadomień. Obejmowały wejście bez wybranego lotu, godzinę 19, PROB30, odladzanie, najtrudniejszy okres, miniaturę, powrót, schowek, ICS, klawiaturę i zachowanie adresu. Pozycja osi pozostała identyczna między ocenami 1/2/3/4, wiersz wsparcia miał 48 px, a znacznik pokrywał się z oceną nagłówka. To zadania automatyczne, nie badanie z pięcioma pasażerami.

Osiem końcowych scen dzień/noc/mgła/śnieg i dodatkowe trzy stany przy 320 px potwierdziły czytelność po zmianie miejsca tekstu. Minimum dużego komunikatu wyniosło 3,25:1, małego tekstu 5,08:1; krótkiego telefonu odpowiednio 4,34:1 i 6,17:1. Nie jest to pełna ocena WCAG. Tło nadal pochodzi z bieżącego METAR-u i nie zmienia się po wyborze przyszłej godziny.

## Zgody, treść i dane

Osiem układów natywnego panelu zgód i 13 rzeczywistych przepływów potwierdziło brak GA/Vercel przed zgodą oraz po odmowie i wycofaniu, zgodę z działającym tagiem i cookies, przeładowanie i cofnięcie w dwóch kartach. Stare ustawienia reklamowe CookieYes nie nadały zgody reklamowej kolejce Google. Żądania zbierające analitykę były przechwytywane. Panel ma PL/EN, równorzędne przyciski i pola co najmniej 44 px. Zdarzenie kliknięcia partnera wymaga tej samej zgody.

Wszystkie 12 poradników oraz 36 układów, osiem nazw tabel, 24 odstępy strzałek i osiem rzeczywistych kopii tekstu przeszły kontrolę. Usunięto wskazane niezręczności, zdublowane tytuły i sklejone strzałki. Pozostały autor, źródła, poprawne metadane, jawne opłaty i bezpłatna reklamacja. Zachowano rozróżnienie świadomego zwrotu oraz jednostronnej decyzji linii.

153 testy obejmują model, parser, źródła, czas, udostępnianie, bufor, zgody i geometrię. ESLint, TypeScript i produkcyjny build przechodzą. Cache zachowuje oryginalne znaczniki czasu, a collector omija publiczny bufor. Poprawiono rzeczywiste przywracanie starych zjawisk po CAVOK; samo 9999 nie oznacza końca każdego zjawiska. Model jakości nie deklaruje przewagi na podstawie jednego przypadku słabej widzialności.

Dowody lokalne: `/workspace/output/krk-lines/`, `/workspace/output/krk-privacy/`, `/workspace/output/krk-open/final-audit/`. Końcowy wynik publikacji: `/workspace/output/krk-final-audit/release.json`. Syntetyczne sceny nie są prognozą na widoczne daty. Nie wykonywano zapisów powiadomień, zmian taryf, zgłoszenia AdSense ani testu fizycznego iPhone'a. Google podejmuje decyzję o akceptacji reklam.
