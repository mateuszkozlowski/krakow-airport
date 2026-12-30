// Liczby do sekcji „Która godzina lotu jest najpewniejsza?” w poradniku „Kiedy w Balicach jest mgła?”.
//
// 1. Pobierz METAR i SPECI dla EPKK tak jak w fog-guide.mjs.
// 2. node scripts/research/low-visibility.mjs EPKK.csv [kolejne.csv] > src/lib/weather/artifacts/low-visibility.json
//
// Dla każdego dnia i godziny czasu lokalnego bierze najgorszy pomiar: widzialność wzdłuż pasa (RVR),
// bo to ona decyduje o lądowaniu, a gdy jej nie podano, widzialność ogólną.
import { readFileSync } from "node:fs";

const FROM = "2016-01-01", UNTIL = "2026-12-25"; // dni czasu lokalnego, włącznie
const zone = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Warsaw", dateStyle: "short", timeStyle: "short" });
const worst = new Map(), seen = new Set();
let withRvr = 0;
for (const file of process.argv.slice(2))
  for (const line of readFileSync(file, "utf8").split("\n")) {
    const m = line.match(/^EPKK,(\d{4}-\d\d-\d\d) (\d\d:\d\d),(.*)$/);
    if (!m) continue;
    const at = Date.parse(`${m[1]}T${m[2]}Z`);
    const [day, time] = zone.format(at).split(" ");
    if (day < FROM || day > UNTIL) continue;
    // Prognoza TREND i uwagi nie są pomiarem.
    const body = m[3].split(/ (?:BECMG|TEMPO|NOSIG|RMK)\b/)[0].split(/\s+/);
    const wind = body.findIndex((x) => /^(\d{3}|VRB|\/{3})(P?\d{2,3}|\/\/)(GP?\d{2,3})?(KT|MPS)$/.test(x));
    const v = body.slice(wind + 1).find((x) => x === "CAVOK" || /^\d{4}(NDV)?$/.test(x));
    if (!v) continue;
    // M oznacza „mniej niż”.
    const rvr = body.map((x) => x.match(/^R\d\d[LCR]?\/([PM]?)(\d{4})/)).filter(Boolean).map((x) => (x[1] === "M" ? +x[2] - 1 : +x[2]));
    const distance = rvr.length ? Math.min(...rvr) : v === "CAVOK" ? 9999 : parseInt(v);
    if (!seen.has(at)) { seen.add(at); if (rvr.length) withRvr++; }
    const key = `${day} ${time.slice(0, 2)}`;
    worst.set(key, Math.min(worst.get(key) ?? Infinity, distance));
  }
if (seen.size < 180000) throw new Error(`Za mało pomiarów: ${seen.size}`);
const grid = () => Array.from({ length: 12 }, () => Array(24).fill(0));
const days = grid(), below550 = grid(), below300 = grid();
for (const [key, distance] of worst) {
  const m = +key.slice(5, 7) - 1, h = +key.slice(11, 13);
  days[m][h]++;
  if (distance < 550) below550[m][h]++;
  if (distance < 300) below300[m][h]++;
}
console.log(JSON.stringify({
  source: "Iowa Environmental Mesonet, EPKK METAR/SPECI", from: FROM, until: UNTIL, timezone: "Europe/Warsaw",
  reports: seen.size, reportsWithRvr: withRvr, days, below550, below300,
}));
