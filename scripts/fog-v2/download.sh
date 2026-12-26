#!/bin/sh
# Pobiera METAR (IEM) i SYNOP (IMGW) do katalogu FOG_DATA, około 90 MB.
set -eu
D="${FOG_DATA:-data/fog-v2}"; mkdir -p "$D/iem" "$D/arch" "$D/arch26"
for s in EPKK EPKT EPRZ LKMT LZTT; do for y in 2018 2021 2024; do
  curl -fsS --retry 3 --retry-all-errors -m 240 -o "$D/iem/${s}_$y.csv" "https://mesonet.agron.iastate.edu/cgi-bin/request/asos.py?station=$s&data=metar&year1=$y&month1=1&day1=1&year2=$((y+3))&month2=1&day2=1&tz=Etc/UTC&format=onlycomma&latlon=no&elev=no&missing=M&trace=T&direct=no&report_type=3&report_type=4"; sleep 2
done; done
B=https://danepubliczne.imgw.pl/data/dane_pomiarowo_obserwacyjne/dane_meteorologiczne/terminowe/synop
for y in 2018 2019 2020 2021 2022 2023 2024 2025; do for s in 566 560 600 660 575 650; do curl -fsS -m 90 -o "$D/arch/${y}_$s.zip" "$B/$y/${y}_${s}_s.zip"; done; done
for m in 01 02 03 04 05 06 07 08 09 10 11; do curl -fsS -m 120 -o "$D/arch26/$m.zip" "$B/2026/2026_${m}_s.zip"; done
