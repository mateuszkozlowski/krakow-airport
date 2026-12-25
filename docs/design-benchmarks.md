# Wzorce dla KRK.flights

25 grudnia 2026, Google Chrome 159.0.8154.112. Obejrzano publiczne strony i dostępne na nich podglądy. Nie jest to badanie użytkowników ani test natywnych aplikacji po zalogowaniu.

| Materiał | Co rzeczywiście było dostępne | Wniosek dla KRK |
| --- | --- | --- |
| [Flighty](https://flighty.com/) | Publiczny podgląd aplikacji z wyraźnymi godzinami i informacjami o locie | Godzina i odpowiedź mają większą wagę niż sterowanie. Nie dodajemy fikcyjnych rejsów. |
| [Airly](https://airly.org/pl/rozwiazania/airly-mobile-apps/) | Po odrzuceniu opcjonalnych cookies: materiały aplikacji z mapą lokalnych, kolorowych punktów | Kolor powinien wskazywać stan dla konkretnego miejsca i czasu. Dla jednego lotniska mapa nie jest potrzebna. |
| [Yuka](https://yuka.io/en/) | Podgląd ekranu: ocena produktu u góry, czynniki poniżej | Najpierw krótka kolorowa ocena, potem dane. Nie przenosimy oceny 0–100 na niewytrenowane prawdopodobieństwo lotu. |
| [Buienalarm](https://www.buienalarm.nl/) | Ekran wyboru lokalizacji, następnie prognoza Amsterdamu otwarta z aplikacji | Jedno zadanie i jedna lokalizacja. Czas pozostaje porównywalny na osi. Nie dodajemy wyboru lotniska ani rozbudowanego formularza. |
| [Things](https://culturedcode.com/things/) i [Linear](https://linear.app/) | Publiczne prezentacje produktów | Konsekwentna typografia, oszczędna nawigacja, spokojne powierzchnie. |
| [jestmgla.pl](https://jestmgla.pl/en/) | Publiczny ekran PL/EN, tablica, prognoza i artykuł o metodzie | Szybka odpowiedź i dobre linki są punktem odniesienia. Nasza szansa to konkretny czas pasażera i odczyty bez przewijania; szczegóły w `competitive-review.md`. |
| [Mobbin](https://mobbin.com/) | Otwarta strona główna i Awards. Awards podawało start głosowania w styczniu 2027. Katalog Browse i Explore kończyły się błędem certyfikatu | Nie opisujemy niedostępnych ekranów ani nie tworzymy listy laureatów. Nie korzystano z płatnego MCP ani nie zmieniano planu. |

UVLens zwróciło błąd certyfikatu. Dribbble nie dostarczyło treści, Behance było zablokowane. Nie wykorzystywano ich jako obejrzanych wzorców.

Właściciel dodał zrzuty przebiegu rezerwacji oraz ikon z Figma Community. Wykorzystano je jako referencje wizualne. Same pliki Community były niedostępne, więc nie deklarujemy odczytania warstw ani skopiowania zasobów. Ikony w implementacji pochodzą z Phosphor (MIT).

## Decyzja

Oryginalny granat i turkus pozostają. Na górze jest krótka, kolorowa ocena dla wybranego czasu. Sterowanie stanowi jeden rząd, a edytor daty rozwija się na żądanie. Oś służy do porównania godzin, a liczby pod nią są szczegółami. Wysokość i kolor dotyczą utrudnień; rząd z okiem dotyczy widzialności. Nie są to procenty odwołania ani potwierdzenie statusu przewoźnika.

Pełne adresy, tytuły i ograniczenia dostępu zapisano w `browser-references.json`. Kontrola implementacji: `../design-qa.md`.

## Ponowne sprawdzenie przy nowej kompozycji

Publiczna strona Flighty i mapa bazowa RainViewer zostały ponownie obejrzane w Chrome. Nie potwierdzono odtwarzania radaru RainViewer; Yr zatrzymało się na błędzie certyfikatu. Wnioski wykorzystane w nowym układzie: jedna powierzchnia głównego zadania, wybrany czas stale przy wyniku oraz spokojne tło danych. Szczegóły i jawnie symulowane persony: [nowa warstwa wizualna](visual-refresh.md).
