# Spójność prognozy, zgody i czytelność osi

Późniejsze uproszczenie wariantów i wspólna kontrola aktualności: [Wybrana godzina i bieżący pomiar](selected-forecast-review.md).

25/26 grudnia 2026. Zmiany po uwagach redakcyjnych i audycie przekazanym przez właściciela. To przegląd ekspercki oraz testy zadaniowe w Chrome, nie badanie z rzeczywistymi pasażerami.

## Co oznacza ocena

`flightOutlook` pozostaje wspólną regułą oceny dla nagłówka, wybranego znacznika, dostępnych opisów osi i podglądu udostępnionego linku. Prognoza podstawowa zachowuje pełny pas. Możliwe pogorszenie otrzymuje kolorowe, półprzezroczyste wypełnienie oraz przerywany obrys. Wypełnienie wraca po rzeczywistych stopniach podstawy; nie zamyka się po przekątnej. Warunki możliwe nie stają się pewną prognozą, a procent scenariusza nadal opisuje pogodę.

Przed wyborem czasu strona pokazuje podsumowanie najbliższych 24 godzin i nie przypisuje użytkownikowi lotu. Przy istotnym pogorszeniu oś zaczyna od jego okolicy, bez zapisywania wybranej godziny. Skrót najtrudniejszego okresu obejmuje dostępne 48 godzin, a miniatura na telefonie przewija widok. Dopiero wybór na osi lub w formularzu ustawia podróż.

Po wyborze widać przylot lub odlot, datę, godzinę i krótki powód. „Co zrobić?” zajmuje stałe miejsce przy komunikacie i jest dostępne przy ostrzeżeniu, także o odladzaniu. Zmiana poziomu nie dodaje belki nad osią. Pierwszy odczyt ma podpisy; wariant pokazuje tylko różniące się wartości. Znikają opisy powtarzające widzialność i chmury, pozostają niezależne zjawiska, granice i braki danych.

## Ciągłość wykresu

Wspólne ścieżki SVG zastępują osobne obramowania godzin. Łączą wzrost i spadek na tych samych współrzędnych. Jeden okres możliwego pogorszenia ma dwa zewnętrzne zakończenia, bez pionowych kresek na każdej godzinie. Prawdziwa luka i nieznana ocena przerywają podstawę. Znany wariant przy nieznanej podstawie nie otrzymuje wymyślonego zielonego zakończenia.

Równe wyświetlane wartości widzialności mają jeden opis zakresu. Zakresy pochodzą z faktycznych granic okresów, także 15-minutowych, a nie z próbek pełnych godzin. Po przewinięciu opis pozostaje w widocznej części zakresu. Oryginalne przyciski, opisy godzin, scenariusze i czasy UTC pozostają odrębne.

## Dane i tekst

Poprawiono dziedziczenie po jawnym CAVOK: późniejsza częściowa zmiana nie może przywrócić wcześniejszego zamglenia i chmur. Samo `9999` nie kasuje zjawiska bez podstawy w komunikacie. Audytowany zapis TAF bez NSW/CAVOK pozostaje niejednoznaczny; nie zastąpiono go domysłem o bezchmurnym niebie.

Czas utworzenia pomiaru strony jest wyznaczany po pobieraniu źródeł. Świeże `fetchedAt` nie wyprzedza wtedy `generatedAt` tylko dlatego, że żądanie trwało kilka sekund. Progi wieku obserwacji i pobrania pozostają zachowane. Nie potwierdzono przyczyny konkretnego historycznego zgłoszenia z audytu bez jego logów.

Poradniki mają poprawione polskie zdania, osobne nazwy tabel i rzeczywiste odstępy przed strzałkami zewnętrznych linków. Zwrot wybrany świadomie po poznaniu opcji odróżniono od zwrotu wykonanego jednostronnie przez linię. Zachowano prawa do wykorzystanych odcinków i powrotu, gdy podróż straciła sens. Opłaty AirHelp i bezpłatna reklamacja pozostają jawne. Model jakości ma poprawną odmianę liczebników i wyraźny komunikat o braku podstaw do wskazania lepszego modelu przy jednym przypadku słabej widzialności.

## Zgody i udostępnianie

Google Analytics, Vercel Analytics i Speed Insights są montowane dopiero po wyraźnej zgodzie. Domyślna odmowa i blokada GA pojawiają się przed skryptami. Zdarzenia CookieYes trafiają do osobnej, niepodłączonej do Google kolejki; wcześniejsza zgoda reklamowa z CMP nie może nadpisać ustawień analityki strony. Rekord CookieYes i identyfikator pozostają zachowane.

Własny, krótki interfejs PL/EN opisuje faktyczne cele i daje równorzędne przyciski odmowy oraz zgody. Korzysta z udokumentowanych API CookieYes. Lokalne preferencje wygasają po 180 dniach; odmowa ma pierwszeństwo przed starszą zgodą dostawcy. Cofnięcie zgody od razu blokuje zbieranie, usuwa tylko ciasteczka analityki i przeładowuje ten sam adres, aby zatrzymać uruchomione skrypty. Zdarzenia kliknięć partnera również wymagają zgody.

Podgląd linku otrzymuje czas oraz przylot lub odlot. Korzysta z prognozy obejmującej tę godzinę i tej samej reguły oceny. Brak danych oznacza brak oceny, bez zastępowania jej bieżącym METAR-em. Ogólny podgląd strony nie deklaruje poziomu ryzyka. Canonical, języki i WebSite pozostają bez parametrów podróży.

## Wydajność i granice

Publiczny obraz danych ma bufor Next o rewalidacji 60 sekund. Zachowuje oryginalne czasy źródeł. Collector i pomiar jakości nadal wywołują pobieranie bez tej warstwy. Rewalidacja w tle nie jest obietnicą maksymalnego wieku 60 sekund; niezależne bramki aktualności nadal mają znaczenie.

Poradników nie wymuszono jako statycznych kosztem języka HTML i kontekstu podróży. Obecny root layout odczytuje nagłówek języka; samo generateStaticParams nie usuwa tej zależności. Dodano strony 404 PL/EN, istniejącą ikonę w kontenerze ICO i CSP w trybie raportowania. CSP nie wymusza polityki ani nie wysyła zgłoszeń do wymyślonego punktu zbierania.

Nie zmieniono taryf dostawców, modelu uczonego ani progów lotniska. Nie zgłaszano AdSense i nie deklarowano certyfikacji zgody reklamowej. Sceny testowe z pogodą trafiły tylko do odizolowanej przeglądarki. Testy dotyku i rozmiarów Chrome nie oznaczają fizycznego badania iPhone'a ani pełnego WCAG. Pełne dowody są w `/workspace/output/krk-final-audit/`, `/workspace/output/krk-lines/`, `/workspace/output/krk-privacy/` i `/workspace/output/krk-open/final-audit/`.
