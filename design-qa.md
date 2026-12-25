# Kontrola projektu KRK.flights

final result: passed

25 grudnia 2026. Trzy rundy uproszczeń po wyborze właściciela: tło zawsze pokazuje bieżące warunki, a oś zachowuje dokładny czas i czytelnie pokazuje wzrost ryzyka. [Decyzje i granice kontroli](docs/visual-refresh.md) oraz [porównanie trzech wariantów](docs/timeline-design.md).

## Trzy rundy

1. **Znaczenie i źródła.** Bieżący METAR i bieżąca pora dnia, niezależnie od wybranej przyszłej godziny. Stare, brakujące i przyszłe pomiary dają neutralne tło. Usunięto KRK, boczne winiety w CSS i grafikach oraz zewnętrzne cienie.
2. **Odczyt i działanie.** Pełniejsze stopniowane wypełnienie i 3-pikselowy brzeg pokazują narastanie. Poprawa jest liczona po wybranym locie, a wariant okresowy pomija niezmienione pomiary. Wpisanie godziny zachowuje główną odpowiedź w widoku.
3. **Korekty z Chrome.** Zamknięto skok nagłówka po przewinięciu osi, zbyt wąską rozwiniętą pomoc i niski kontrast linków oraz kolorowego komunikatu na jasnych chmurach. Pomoc pozostaje schowana, a otwarta ma pełną szerokość.

## Wyniki

84 testy, ESLint, TypeScript i produkcyjny build przechodzą. Chrome 159 sprawdził PL/EN przy 320, 390, 768, 899, 1280, 1440 i 1920 px w odpowiednich zestawach. Oś zachowuje godziny, braki danych i rozróżnienie podstawowego ryzyka od przerywanego wariantu. Narastanie 1→2→4 zwiększa wysokość i kolor; płaski trudny okres nie dostaje znaku wzrostu. Hover i pojawienie się powrotu nie przesuwają osi.

Dwanaście kombinacji okna i języka potwierdziło widoczność odpowiedzi po wpisaniu czasu, wybór późniejszej poprawy, brak przepełnienia, brak dekoracyjnego KRK i bocznych gradientów oraz niezależność tła od wyboru. Sześć przypadków nieaktualnych, brakujących i przyszłych danych przechodzi do neutralnego tła. Zmiana świeżego METAR-u zmienia scenę; powrót do karty po wygaśnięciu źródła ją wygasza.

Osiem końcowych scen obejmuje dzień, noc, mgłę i śnieg na telefonie i desktopie. Celowany pomiar dużego kolorowego komunikatu dał minima 3,51:1 na śniegu, 4,62:1 na mgle i 6,36:1 w dzień. Nie jest to pełna ocena WCAG. Osobny przegląd telefonu potwierdził panele, Escape, pełną szerokość pomocy i stabilny przycisk powrotu.

Przepływy udostępniania, kalendarza i kopiowania reklamacji działają. Poradniki oraz zmiana języka zachowują czas i kierunek, a canonical i schema pozostają bez parametrów podróży. Dwanaście wersji poradników zachowuje treść w HTML, źródła, autora, języki i dane strukturalne. Sitemap ma 24 unikalne adresy. Zestawy kontroli są w `docs/current-ux/`, pełne obrazy i dowód publikacji w `/workspace/output/krk-simplifications/`.

Dane scen są demonstracyjne i trafiają tylko do odizolowanej przeglądarki. Trzy persony były symulacjami zadań, nie badaniem z pasażerami. Fizycznego iPhone'a, pełnego WCAG i decyzji AdSense nie potwierdzono. Nie zmieniono taryf dostawców ani modelu pogodowego; nie wysyłano powiadomień lub zgłoszenia reklamowego.
