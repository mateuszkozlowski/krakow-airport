# KRK.flights: kolejne funkcje

Rdzeń produktu: pasażer wybiera godzinę przylotu lub odlotu i szybko rozumie warunki w Balicach. Nie mamy rozkładu ani rzeczywistego statusu poszczególnych lotów; nie wyciągamy z pogody procentu ich odwołań. Pierwszeństwo mają rzeczy, które wyjaśniają decyzję lub pozwalają ocenić jakość prognozy. Interfejs pozostaje prosty, bez dokładania kolejnego pulpitu.

## Teraz: podstawa i wiarygodność

1. **Regularna historia.** Zapisuj prognozy przed zdarzeniem i porównuj je z późniejszymi METAR-ami. Monitoruj liczbę zapisów, opóźnienie kolektora, kompletność i niezależne epizody. Miara pogody nie jest miarą odwołanych lotów. Weryfikuj zużycie Redis/Vercel i rzeczywiste wykonania GitHub Actions.
2. **Jakość w czasie.** Pokaż liczbę wspólnych przypadków, niepewność i zasięg czasowy. Podział na pory roku lub horyzonty pokaż dopiero, gdy dane będą wystarczające; nie rób rankingu z jednego epizodu mgły. Wyniki modelu badawczego nie zmieniają osi.
3. **Powrót do najważniejszej godziny.** Sprawdź z użytkownikami, czy powrót z przyszłej godziny do „Teraz” jest widoczny, czy różne poziomy ostrzeżeń są zrozumiałe bez legendy oraz czy czytnik ekranu i klawiatura obsługują oś. To ulepszenia istniejącego widoku, nie nowy moduł.

## Następne eksperymenty, po sprawdzeniu danych

| Pomysł | Dla kogo i po co | Warunek przed wdrożeniem |
| --- | --- | --- |
| Okno poprawy | Osoba czekająca na przylot szybko zobaczy, kiedy prognoza może się poprawić. | Co najmniej 2 kolejne godziny oceniane spójnie, bez pominięcia gorszych scenariuszy i braków; tekst nadal mówi o prognozie. |
| Co się zmieniło od poprzedniego meldunku | Pasażer zobaczy, czy widzialność faktycznie maleje lub rośnie. | Świeże, porównywalne pomiary METAR z czasami; bez trendu przy braku danych, korekcie lub zbyt dużej przerwie. |
| Sezonowy obraz mgły | Osoba dopiero planująca podróż porówna miesiące i pory dnia. | Rozwijać już istniejący poradnik z liczbą obserwacji i jasną metodą, bez traktowania historii jako szansy dla konkretnego lotu. |
| Jedno konkretne działanie | Przy gorszej pogodzie krótka droga do właściwego poradnika lub oficjalnej tablicy lotów. | Działanie wynika z widocznego problemu, nie odciąga od osi i nie sugeruje aktualnego statusu rezerwacji. |
| Lokalna aktualność źródeł | Osoba widzi, z którego meldunku pochodzi aktualny pomiar. | Nie pokazywać bieżącej godziny jako godziny wydania METAR-u; brak źródła i opóźnienie odróżniać od dobrej pogody. |

## Później i po sprawdzeniu praw do danych

- **Powiadomienia** nie są częścią obecnego projektu. Wracać do nich tylko, jeśli właściciel zmieni decyzję i będzie osobna zgoda użytkownika, stabilny scheduler i jasny koszt dostarczenia.
- **Status konkretnego lotu, numer rejsu, przewoźnicy i alternatywne połączenia** wymagają źródła rozkładu i aktualizacji z prawami do komercyjnego użytku. Bez niego nie obiecywać statusu ani nie odtwarzać rozkładu z pogody.
- **Inne lotniska** tylko tam, gdzie jest wyraźny popyt, odpowiednie źródła i osobna walidacja. Nie tworzyć automatycznych kopii pod SEO.
- **Rozszerzenia modelu** takie jak ensemble, nowe chmury czy lokalne cechy trzeba porównać na prognozach faktycznie dostępnych przed zdarzeniem. Bez potwierdzenia po horyzontach i sezonach nie zmieniać głównego silnika ani nie pokazywać procentu szans lotu.
- **Google i przychody**: poprawiać istniejące poradniki zgodnie z Search Console, nie produkować stron pod warianty fraz. Aktywność AirHelp oraz prawa do użycia Open-Meteo i hostingu przy afiliacji/reklamach wymagają sprawdzenia przed rozszerzeniem monetyzacji. AdSense nie jest gwarantowane.

## Jak wybierać

Co miesiąc sprawdzaj dostępne dane z Search Console, jakość źródeł oraz kilka prawdziwych zadań na telefonie i desktopie. Pierwszeństwo ma funkcja, która pomaga odpowiedzieć na konkretne pytanie pasażera, ma wiarygodne źródło i nie wymaga płatnej infrastruktury. Mierz użycie tylko po zgodzie na statystyki. Nie wnioskuj o przyczynie zmiany ruchu bez uwzględnienia sezonu i dni z mgłą.
