# Wysokość chmur: przegląd danych

Przy prognozie przylotu podstawa chmur ma znaczenie, ale nie jest tym samym co zachmurzenie wyrażone w procentach. W szczególności `cloud_cover_low` w Open-Meteo opisuje udział zachmurzenia w dolnej warstwie atmosfery, a nie wysokość najniższej warstwy BKN/OVC lub widzialność pionową. Nie należy zamieniać tych danych na podstawę chmur.

- METAR EPKK: bieżący pomiar, nie prognoza; BKN/OVC/VV są dekodowane do podstawy, a brak wartości nie oznacza bezchmurnego nieba. Depesza może być nieaktualna.
- TAF EPKK: źródło prognozowe dla okresu ważności; zmiany i scenariusze są odczytywane przez istniejący parser. Nie interpolujemy chmur z przyszłych pomiarów.
- Prognoza obszarowa: zmienna `cloud_cover_low` jest dostępna, ale nie ustala pułapu chmur. Darmowe API Open-Meteo ma ograniczenie do zastosowań niekomercyjnych; witryna z reklamą wymaga odpowiednich warunków/licencji. Nie dodano zapytań ani nowej cechy do modelu.
- Pozostałe źródła należy rozważać dopiero po weryfikacji pokrycia EPKK, praw do użytku komercyjnego, dostępności archiwum pojedynczych prognoz i kosztów.

Aby porównać źródła, należy zapisywać wydane wcześniej prognozy i przydzielać je do późniejszych obserwacji METAR. Wyniki pokazać osobno według wyprzedzenia, pory roku, dostępności danych oraz dla niskiego pułapu i widzialności. Reanaliza lub prognoza pobrana po fakcie nie potwierdza, że dane były wtedy dostępne. Nie przeprowadzono tutaj takiego porównania ani nie wdrożono nowego modelu chmur. Same pomiary historyczne nie pozwalają policzyć skuteczności prognozy.

Źródła: [Aviation Weather Center](https://aviationweather.gov/data/api/), [Open-Meteo documentation](https://open-meteo.com/en/docs), [Open-Meteo terms](https://open-meteo.com/en/terms), [PAŻP: ILS/DME w Krakowie](https://www.pansa.pl/nowy-system-ils-dme-krw-w-porcie-lotniczym-krakow-rozpoczal-prace-operacyjna/). Komunikat PAŻP potwierdza uruchomienie nowego systemu w październiku 2026; nie potwierdza samodzielnie daty wdrożenia CAT II. Komunikat ULC był niedostępny dla automatycznego odczytu. Nie przedstawiamy daty ani efektu 77% jako zweryfikowanych faktów.

## Retrospektywny test prostego przybliżenia

Na tych samych depeszach EPKK 2021–2025 porównałem dwa proste sygnały znane **przed** pomiarem docelowym: utrzymanie obecnego pułapu oraz oszacowanie wysokości kondensacji `125 m × (temperatura − punkt rosy)`. Sprawdzany był pułap poniżej 200 ft po 2, 6 i 12 godzinach; obserwacje bez rozstrzygalnego pułapu lub temperatury/punktu rosy pominięto, a punkty startowe wybrano co 6 godzin UTC. To historyczny test sygnałów, nie prognoz TAF, nie niezależne próby pogodowe i nie porównanie dostępnych archiwalnych prognoz numerycznych.

| Wyprzedzenie | Par pomiarów | Faktycznych niskich pułapów | Trafienia / fałszywe alarmy: utrzymanie | Trafienia / fałszywe alarmy: przybliżenie |
| --- | ---: | ---: | ---: | ---: |
| 2 h | 7 299 | 105 | 70 / 41 | 66 / 460 |
| 6 h | 7 297 | 110 | 33 / 78 | 52 / 473 |
| 12 h | 7 296 | 110 | 15 / 96 | 24 / 502 |

Przybliżenie daje więcej fałszywych alarmów i nie jest wiarygodnym substytutem prognozy podstawy chmur. Nie zostało podłączone do strony. Wyniki miesięczne: [cloud-proxy-backtest-2021-2025.json](cloud-proxy-backtest-2021-2025.json); skrypt: `scripts/research/cloud-proxy-check.py`. Błędy w wyniku dla zero-jedynkowych prognoz nie są skalibrowanymi prawdopodobieństwami.
