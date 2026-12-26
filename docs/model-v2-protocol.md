# Model mgły 2 h, wersja 2: protokół

Zapisany 26 grudnia 2026, przed uczeniem i przed obejrzeniem wyników.

- Cel, dopasowanie odczytu (±15 min), podziały lat i cechy bazowe jak w `docs/model-polish-protocol.md`. Horyzonty 2 h i 6 h.
- Dane: METAR EPKK, EPKT, EPRZ, LKMT, LZTT (IEM) i godzinowe SYNOP IMGW: Balice, Katowice, Bielsko-Biała, Nowy Sącz, Tarnów, Kasprowy Wierch. Każda stacja ma odpowiednik na żywo (NOAA, `danepubliczne.imgw.pl/api/data/synop`).
- Dostępność: METAR sąsiada nie nowszy niż prognoza i nie starszy niż 75 min. SYNOP najpóźniej sprzed 30 min i nie starszy niż 2,5 h.
- Kandydaci: v1 (58 cech, regresja, C=0,01); + słońce; + sąsiednie METAR-y; + IMGW; wszystko; boosting 150×15 liści; boosting 400×8 liści, krok 0,04; średnia logitów regresji „wszystko” i boostingu 400×8.
- Wybór: najniższy łączny Brier w latach 2022, 2023 i 2024, przy poprawie także dla godzin z dobrą widzialnością (≥550 m).
- Test końcowy, raz: uczenie 2018–2023, kalibracja 2024, sprawdzenie na 2025 i styczniu–listopadzie 2026. Październik i listopad 2026 nie były używane przez żaden wcześniejszy model.
- Wersja 2 nadaje się do pomiaru na stronie, gdy na październiku–listopadzie 2026 i na całości testu ma niższy Brier niż v1, a 95-procentowy przedział dla całości nie obejmuje zera.

## Wybór, zapisany przed testem końcowym

- 2 h: średnia logitów regresji „wszystko” i boostingu 400×8. Łączny Brier 0,008399 wobec 0,009088 dla v1.
- 6 h: boosting 400×8. Łączny Brier 0,012020 wobec 0,013046 dla v1.
