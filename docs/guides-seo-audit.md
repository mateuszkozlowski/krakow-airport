# Poradniki: treść, Google i AdSense

Stan audytu: 25 grudnia 2026. Zakres: sześć poradników w wersjach PL i EN, ich indeks, metadane, dane uporządkowane i sitemap. Punktem wyjścia był commit `2bfcbf8` oraz wcześniejsza odmowa AdSense „Treści o niskiej wartości”.

## Ocena gotowości

Po wdrożeniu i sprawdzeniu aktualnej wersji rekomenduję ponowne zgłoszenie do oceny. Serwis ma samodzielną wartość: narzędzie pogodowe dla EPKK oraz poradniki rozwiązujące konkretne problemy pasażera. Oferta partnera jest dodatkiem do bezpłatnej ścieżki działania.

Nie można potwierdzić, że AdSense przyjmie witrynę. Google ocenia całą stronę, a audyt nie daje dostępu do decyzji ani szczegółów konta wydawcy. Nie znaleziono podstaw do obietnic opartych na liczbie tekstów, słów, odwiedzin lub samym dodaniu schema.

## Co poprawiono

| Poradnik                   | Wartość dla czytelnika                                                                                                                                                                    |
| -------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Mgła w Balicach            | Wybór czasu lokalnego, daty i kierunku podróży; wyszukiwanie po numerze lotu; bezpośrednie linki do oficjalnych przylotów i odlotów; rozróżnienie prognozy od statusu rezerwacji.         |
| Odwołany lot               | Wybór zwrotu lub zmiany trasy, termin zwrotu ceny biletu, zgoda na voucher oraz dokumentowanie odmowy pomocy przed zakupem zastępczego biletu.                                            |
| Opóźniony lot              | Progi opieki, rozróżnienie opóźnienia startu i dotarcia do celu oraz dokumenty dotyczące przesiadki i kolejnych zmian godziny.                                                            |
| Przekierowanie do Katowic  | Punkt zbiórki, bagaż, uzgodniony cel przejazdu i dowody kosztów; osobna instrukcja dla osoby odbierającej pasażera z Balic. Nie dopisano niezweryfikowanych rozkładów ani cen transferów. |
| Hotel i posiłki            | Pytania do obsługi oraz tabela danych potrzebnych do rozliczenia posiłku, noclegu i przejazdu. Zwrot kosztów opieki jest wyraźnie oddzielony od ryczałtu.                                 |
| Odszkodowanie i reklamacja | Zakres lotów objętych zasadami UE, przewoźnik wykonujący rejs, trzy rodzaje żądań, bezpłatna reklamacja z kopiowalnym wzorem i następne kroki po odmowie.                                 |

Te same zadania i uzupełnienia są dostępne w obu językach. Treść nie jest serią stron tworzonych przez podmianę miasta lub numeru lotu. Nie dodano fikcyjnych lotów, doświadczeń podróżnych, opinii ani kwalifikacji autora. Krótkie odpowiedzi i tabele mają pomagać w decyzji, bez sztucznego wydłużania tekstów.

## Linkowanie i indeksowanie

- Każdy poradnik ma linki przy konkretnych instrukcjach oraz sekcję powiązanych tekstów. Linki wewnętrzne prowadzą do tego samego języka, a odsyłacze do sekcji są objęte testem poprawności.
- Indeks wyjaśnia różnicę między zwrotem biletu, opieką a odszkodowaniem. Zawiera normalne linki HTML do wszystkich sześciu tekstów oraz powrót do prognozy.
- Treść, tytuł, autor, data sprawdzenia, źródła, nawigacja i linki są renderowane przez serwer. Czytanie poradnika nie wymaga działania panelu pogodowego ani skryptu reklamowego.
- Każdy tekst zachowuje własny tytuł, opis, canonical i wzajemne alternatywy `pl-PL` / `en-GB`; `x-default` wskazuje wersję polską. Linki do tych samych stron są w sitemapie, bez duplikatów starych adresów.
- Poradniki otrzymały metadane Open Graph typu `article`. Pierwszy skrypt JSON-LD pozostaje obiektem `Article` z rzeczywistym autorem, datami, adresem strony, obrazem i źródłami. Drugi opisuje widoczną ścieżkę `BreadcrumbList`. Indeks ma `CollectionPage` z `ItemList`.
- `lastModified` w sitemapie jest ustawiane tylko dla sprawdzonych poradników i ich indeksu. Nie przypisujemy daty przeglądu treści wszystkim pozostałym podstronom. Data pozostaje stałą redakcyjną, nie bieżącym czasem każdego wdrożenia.

Canonical i schema pomagają opisać stronę. Nie są potwierdzeniem indeksacji, pozycji w Google ani akceptacji AdSense. Ostateczny odczyt wdrożonego HTML i widoków wykonuje kontrola przeglądarkowa po wspólnym buildzie.

## Źródła i granice weryfikacji

25 grudnia 2026 sprawdzono odpowiedzi HTTPS oraz treść oficjalnych stron:

- [Kraków Airport: odloty](https://krakowairport.pl/pl/pasazer/loty/polaczenia/odloty) i [przyloty](https://krakowairport.pl/pl/pasazer/loty/polaczenia/przyloty), także odsyłacze wersji angielskiej znalezione w nawigacji lotniska. Ogólny link do strony głównej zastąpiono właściwymi tablicami.
- [PAŻP: nowy ILS w Krakowie](https://www.pansa.pl/nowy-ils-w-krakowie-uzyskal-dopuszczenie-do-pracy-operacyjnej/). Komunikat opisuje plan CAT II w I kwartale 2027 po certyfikacji i spełnieniu wymagań. Poradnik przedstawia go jako plan, bez obietnicy końca zakłóceń.
- [Your Europe: prawa pasażerów lotniczych](https://europa.eu/youreurope/citizens/travel/passenger-rights/air/index_pl.htm). To źródło podstawowych wyborów po zakłóceniu i dalszej ścieżki reklamacji. Poradniki odsyłają także do rozporządzenia 261/2004.

Portal pasażerski ULC zwrócił w tym środowisku HTTP 403. Pozostawiono istniejące odwołanie do oficjalnego organu oraz działające źródło UE; nie dopisano niesprawdzonych adresów formularzy ani szczegółowych terminów polskiej procedury.

Nie dodano bezpośrednich formularzy linii, których działania nie udało się potwierdzić. W Chrome adres Ryanair przekierował do panelu zgłoszeń z pustą treścią, a easyJet zakończył się błędem certyfikatu. Sam status 200 formularza pobranego jako HTML nie został uznany za dowód jego działania. W poradniku pozostaje instrukcja wyboru oficjalnego formularza przewoźnika wykonującego rejs. Nie wysłano żadnej reklamacji.

## Co wynika z zasad Google

| Rodzaj                                   | Wniosek                                                                                                                                                                                                                                                                                                                                                          |
| ---------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Wymóg zasad wydawcy                      | [Reklamy na ekranach bez treści wydawcy](https://support.google.com/publisherpolicies/answer/11112688?hl=pl) są niedozwolone także przy treści o niskiej wartości. Sam indeks nawigacyjny lub alert nie powinien być traktowany jak pełny artykuł do monetyzacji.                                                                                                |
| Wymóg zasad wydawcy                      | [Zasady dotyczące spamu](https://support.google.com/publisherpolicies/answer/11035931?hl=pl) obejmują także strony z reklamami Google. Kopiowanie, strony doorway i afiliacja bez wartości dodanej nie są rozwiązaniem odmowy.                                                                                                                                   |
| Wskazówki jakościowe AdSense             | [Treści i wygoda użytkowników](https://support.google.com/adsense/answer/10015918?hl=pl) wskazują na oryginalną wartość, użyteczność, czytelność i działającą nawigację. Nie ustanawiają gwarantującej akceptację liczby artykułów ani słów.                                                                                                                     |
| Wskazówki Search                         | [Article](https://developers.google.com/search/docs/appearance/structured-data/article) i [BreadcrumbList](https://developers.google.com/search/docs/appearance/structured-data/breadcrumb) opisują zawartość strony dla wyszukiwarki. Google nie gwarantuje wyświetlenia wyników rozszerzonych.                                                                 |
| Oddzielny wymóg przy wyświetlaniu reklam | [Zarządzanie zgodą dla EOG, Wielkiej Brytanii i Szwajcarii](https://support.google.com/adsense/answer/13554116?hl=pl) wymaga certyfikowanej platformy CMP z TCF dla reklam spersonalizowanych w tych regionach. Dokument rozróżnia także ruch z reklamami niespersonalizowanymi i ograniczonymi. Sama obecność banera cookie nie potwierdza konfiguracji reklam. |

Odmowa AdSense nie oznacza automatycznie ręcznego działania w Search Console. Są to różne oceny i różne panele.

## Co pozostaje do potwierdzenia

1. Wspólny produkcyjny build i kontrola Chrome potwierdziły 12 tekstów PL/EN, Article i BreadcrumbList, indeks CollectionPage/ItemList, linkowanie oraz 24 adresy sitemapy. Dodatkowo przejście przez poradnik zachowuje wybraną godzinę i kierunek, podczas gdy canonical i schema pozostają bez parametrów. Odczyt publicznego wdrożenia jest zapisywany po publikacji w `/workspace/output/krk-release/`.
2. Właściciel powinien sprawdzić dokładny stan witryny i ewentualne dodatkowe wymagania na swoim koncie AdSense. Ponowne zgłoszenie odbywa się w tym panelu. Nie ma podstaw do deklaracji „AdSense przeszedł” bez decyzji Google.
3. Przy dodawaniu rzeczywistych reklam trzeba zweryfikować identyfikator wydawcy, miejsca emisji, wymagane informacje o danych i właściwą konfigurację zgód. W tej zmianie nie dodano kodu AdSense ani nie zmieniono usług lub kont.
4. Plan wdrożenia CAT II i zewnętrzne strony pomocy wymagają późniejszych przeglądów. Datę sprawdzenia należy zmienić po faktycznym przeglądzie treści.

## Sprawdzenia kodu

- Testy poradników: 6/6. Obejmują tłumaczenia i slugi, istnienie docelowych sekcji linków, wzajemne alternatywy sitemap, zakres dat przeglądu, ujawnienia partnerskie i wycofane adresy.
- TypeScript: `tsc --noEmit --incremental false`, poprawny.
- ESLint dla zmienionych plików aplikacji i testu: poprawny.

Materiały z weryfikacji roboczej: `/tmp/krk-chrome/research/adsense-observations.json`, `/tmp/krk-chrome/research/guides-google-sources.json` oraz `/tmp/krk-chrome/research/airline-forms-observations.json`. Są to lokalne dowody z sesji, nie publiczne adresy ani potwierdzenie decyzji Google.
