# Dane do przyszłego badania widzialności

Zakres badawczy: METAR EPKK, widzialność ogólna <1000 m. To nie jest ani RVR, ani prawdopodobieństwo odwołania czy opóźnienia lotu. Prognoza pasażerska, model i progi nie zostały zmienione. Dotychczasowy eksperyment <550 m pozostaje oddzielny.

## Dane i chronologia

Kolektor zapisuje pierwszą otrzymaną wersję depesz METAR i TAF z surową treścią, czasem depeszy, pobrania, zapisu i źródłem. Poprawiona depesza o tym samym czasie jest osobnym rekordem. W bazie nie ustawiamy czasu wygaśnięcia ani automatycznego usuwania danych badawczych. `PERSIST` usuwa pozostały czas wygaśnięcia kluczy po poprzednim wdrożeniu. Nie przywróci to danych już wcześniej usuniętych. Sama baza nie jest kopią zapasową; pojemność i politykę dostawcy trzeba kontrolować osobno. Nie przypisujemy wstecznej daty otrzymania wcześniejszym meldunkom zwróconym przez API; stare rekordy bez potwierdzonego czasu pobrania nie dowodzą historycznej dostępności. Zapisy MOSMIX i wcześniejszych predykcji pozostają bez zmian. Awaria archiwum nie blokuje kolektora ani powiadomień.

`/api/weather/quality` ocenia dotychczasowe 400 dni. Całe archiwum pozostaje w bazie oraz w eksporcie; to ograniczenie liczby danych ładowanych przy każdym publicznym żądaniu, nie termin ich usunięcia. Strona jakości zachowuje okno 90 dni.

`/api/weather/quality` zawiera `sourceHealth`: dostępność odczytu archiwum, najnowszy zapis, czas pobrania i wydania oraz liczbę różnych meldunków lub wydań w 24 godzinach. Brak zapisu jest oznaczony jako `null`, nie dowodzi awarii: TAF i MOSMIX mają inną częstotliwość niż METAR. Dla ostatniego MOSMIX podano dostępność wartości poszczególnych pól, bez utożsamiania braku z wartością zero. Licznik kolektora mierzy przedziały z udanym zapisem historii, a nie skuteczność każdego źródła.

## Metodologia i ograniczenia

`forecastDiagnostics` porównuje MOSMIX VV10 i utrzymanie ostatniej widzialności na tych samych godzinach, bez wymogu wystąpienia PROB w TAF. Na tym zbiorze podaje Brier, liczniki, pięć przedziałów kalibracji oraz osobne wyniki, gdy w chwili prognozy jest dobrze (możliwy początek spadku) lub źle (możliwa poprawa). Próg 50% użyty do liczników jest tylko umownym progiem badawczym. Wyniki nie świadczą o jakości przewidywania lotów.

TAF porównujemy również jako dwie osobne kategorie: warunki dominujące i wystąpienie w którymkolwiek wariancie. Na identycznych godzinach pokazujemy kategorie MOSMIX i utrzymania pogody. TEMPO ani BECMG nie stają się przez to prawdopodobieństwami. Dane sprzed dodania tych pól mają brak kategorii, nie 0. Dotychczasowa próba z liczbowym PROB jest zachowana oddzielnie. Wybiórcze występowanie PROB i zależności między kolejnymi godzinami ograniczają wnioski.

Liczniki granic epizodu wymagają pomiaru o godzinę wcześniej i zgodności stanu w chwili prognozy: początek, gdy było dobrze i nastąpiło pogorszenie; koniec, gdy było źle i nastąpiła poprawa. Brak pomiaru wyklucza granicę. To liczba zweryfikowanych godzin granicznych, nie kompletna ocena czasu ostrzeżenia, czas trwania mgły ani liczba alarmów dla pasażerów. Przy co najmniej pięciu tygodniach z danymi API podaje orientacyjny 95-procentowy przedział różnicy Brier MOSMIX i utrzymania pogody, uzyskany przez 1000 sparowanych losowań całych tygodni UTC. Pięć tygodni to tylko próg techniczny, nie dowód wiarygodności statystycznej; epizody mogą trwać dłużej lub zależeć od pory roku. Ocena ostrzeżenia przed początkiem epizodu i uogólnienie na sezony wymagają dalszego, zamrożonego protokołu i odpowiednio wielu niezależnych epizodów.

## Rozpoznanie dodatkowych źródeł

31 grudnia 2026 sprawdzono [aktualny JSON stacji synoptycznych IMGW](https://danepubliczne.imgw.pl/api/data/synop) i [opis API](https://danepubliczne.imgw.pl/apiinfo). Stacja oznaczona „Kraków” ma ID **12566**, takie samo jak Balice/MOSMIX; nie należy nazywać jej niezależnym czujnikiem centrum ani wyspy ciepła. API podaje m.in. temperaturę, wilgotność, wiatr, opad i ciśnienie oraz godzinę pomiaru. Nie zweryfikowano aktualnej, dostępnej w czasie rzeczywistym stacji miejskiej i jej dokładnego położenia, opóźnienia publikacji ani kompletnej historii. Nie dodano zewnętrznych stacji do modelu ani kolektora na podstawie samej nazwy. [Warunki IMGW](https://danepubliczne.imgw.pl/regulations) należy ponownie sprawdzić przed wykorzystaniem, wraz z obowiązkowym oznaczeniem źródła i przetworzenia.

Do kolejnego etapu potrzebne są: potwierdzone współrzędne i wysokość stacji, licencja dla planowanego użycia, rzeczywiste czasy pierwszej dostępności, kontrola luk i jakości, oraz co najmniej pełny sezon; żadna z tych rzeczy nie wynika z samej liczby historycznych METAR. Zmiany powinny być ocenione chronologicznie, z oddzielną kalibracją i nietkniętym okresem testowym, również dla początków i końców niskiej widzialności, względem prognoz wydanych przed danym wyprzedzeniem. Porównanie lokalnych cech opisano w `docs/local-weather-context.md`.

## Eksport do pracy

Można wykonać odczytowy eksport NDJSON z zachowaniem nazw zbiorów, wyników czasowych Redis i danych w ich oryginalnym kształcie:

```sh
node scripts/export-weather-research.mjs ./krk-weather-archive.ndjson
```

Wymaga `UPSTASH_REDIS_REST_URL` i `UPSTASH_REDIS_REST_TOKEN` w środowisku. Nie zapisuj sekretów do repozytorium i nie pokazuj ich w terminalu. Skrypt nie nadpisuje istniejącego pliku, ustawia prawa tylko dla właściciela, wypisuje liczbę rekordów oraz SHA-256. Eksport ma ustalony górny punkt czasowy osobno dla każdego zbioru; nie jest transakcyjną migawką wszystkich zbiorów naraz. Należy zachować co najmniej dwie kopie w niezależnych miejscach i zweryfikować sumę. Nie jest to automatyczny backup ani gwarancja przechowania przez dostawcę.

## Ciągłość METAR i model v2

Od tej zmiany produkcyjny kolektor wymusza odświeżenie METAR u źródła zamiast opierać się na trzyminutowym cache strony. Jeśli źródło jest niedostępne, dotychczasowe zasady oznaczania świeżości nadal obowiązują. Archiwum przegląda również raporty z ostatnich 30 godzin obecne w otrzymanej odpowiedzi: spóźniona depesza dostaje prawdziwy czas pobrania i zapisu oraz `discoveredViaHistory: true`. Nie oznacza to, że była dostępna w chwili wydania. Identyczna depesza nadal trafia do archiwum tylko raz; późniejsze poprawki są osobne.

Modele mgły v2 dla 2 i 6 godzin zapisują wyłącznie badawcze prognozy równoległe. Nie wpływają na ocenę pasażerską ani powiadomienia, a model v1 pozostaje punktem odniesienia. Cechy i artefakty modelu pozostają identyczne z przekazaną wersją. Wymagane są odpowiednio kompletne aktualne i historyczne obserwacje; braki powodują pominięcie prognozy, a nie zastąpienie pomiarów domysłami. Źródła to sąsiednie METAR-y NOAA oraz SYNOP i lokalne pomiary IMGW. Przedziały 2 i 6 godzin liczą się od czasu METAR, więc rzeczywisty czas wyprzedzenia od zapisu jest krótszy.

`fogV2` w `/api/weather/quality` ocenia ostatnie 400 dni i pokazuje liczbę wywołań i predykcji z ostatniej doby oraz ostatnie brakujące lub niedostępne źródła. `all` i `allCurrentlyClear` zestawiają model z v1 i utrzymaniem pomiaru bez wymogu liczbowego TAF; `paired` i `currentlyClear` zawierają wyłącznie te same godziny z jednoznacznym, wyraźnie zapisanym PROB. Sam TEMPO lub kategoria TAF nie jest prawdopodobieństwem 0%. Liczba próbek i wystąpień jest ważniejsza od wczesnego rankingu Brier.

Zbiory `krk:v2:fog-inputs`, `krk:v2:fog-local`, `krk:v2:fog-v2-predictions` i `krk:v2:fog-v2-collection` nie mają automatycznego terminu wygaśnięcia. Eksport badawczy obejmuje je razem z pozostałymi zbiorami. Pierwsze prognozy wymagają zebrania historii SYNOP, w tym odczytu sprzed trzech godzin. Kontroluj miejsce w bazie i wykonuj niezależne kopie; `PERSIST` nie jest backupem.

Sposób zapisu i eksportu prób decyzji opisuje `docs/decision-audit.md`.
