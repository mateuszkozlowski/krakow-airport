# Wzrost w wyszukiwarce: punkt odniesienia

Dane przekazane przez właściciela z Search Console obejmują 25 września–24 grudnia 2026. Wpisane wiersze wyszukiwań nie są rozłącznymi grupami użytkowników; dane generatywnej AI mają inną definicję wyświetlenia i nie należy ich dodawać do wyników wyszukiwania.

| Zapytanie | Kliknięcia | Wyświetlenia | CTR wyliczony z wiersza |
| --- | ---: | ---: | ---: |
| pogoda kraków-balice mgła | 37 | 202 | 18,3% |
| lotnisko balice mgła dzisiaj | 19 | 188 | 10,1% |
| mgła lotnisko kraków balice | 2 | 278 | 0,7% |
| pogoda balice lotnisko | 7 | 330 | 2,1% |
| lotnisko krakow mgla | 2 | 207 | 1,0% |

Hasła z małym CTR mogą mieć inną pozycję lub intencję: bez danych według strony, pozycji, urządzenia i dat nie przypisujemy przyczyny samemu tytułowi. Ogólny temat „mgła w Krakowie” nie oznacza automatycznie warunków na lotnisku. Frazy po angielsku mają mniejsze próbki; nie tworzymy osobnych stron dla wariantów pisowni.

Po wdrożeniu porównaj te same strony i grupy fraz w dwóch pełnych porównywalnych oknach w Search Console, osobno urządzenia i kraje. Notuj wyświetlenia, kliknięcia, CTR oraz średnią pozycję. Sprawdź również strony z pytaniami `fog forecast krakow airport` i `krakow airport fog`; nie dokładaj ich do powyższych polskich grup. Zestaw pogodę i obecność dni z mgłą z każdym okresem: ruch jest sezonowy, więc bez tego nie da się wiarygodnie przypisać zmian wdrożeniu. Wyniki AI traktuj jako osobny eksperymentalny raport, nie jako ruch z wejść.

Zachowujemy jeden poradnik historyczny, jeden praktyczny poradnik o mgle i stronę główną z aktualnymi danymi. Poradnik historyczny pokazuje udział pomiarów, nie prawdopodobieństwo dla przyszłego lotu. Linkuje do bieżącej prognozy i praktycznych wskazówek. W HTML działają canonical, hreflang, Article i BreadcrumbList; sama ich obecność nie gwarantuje indeksowania ani wyniku rozszerzonego. Search Console jest potrzebne, aby zweryfikować faktyczne indeksowanie i ewentualne błędy; nie było do niego dostępu podczas tej zmiany.

Strona z wynikami porównuje dostępne przed zdarzeniem prognozy 2 h z późniejszymi obserwacjami. Próbki kolejnych godzin nie są niezależnymi epizodami, a przypisanie 0/100% bazowemu TAF jest uproszczeniem. Dotychczasowy dzienny collector oraz retencja 90 dni nie zapewniają licznych zdarzeń mgły ani pełnego pokrycia sezonów. Nie uruchomiono częstszego schedulera ani nie włączono powiadomień.
