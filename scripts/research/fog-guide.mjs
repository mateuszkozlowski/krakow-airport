// Liczby do poradników „Kiedy w Balicach jest mgła?” i „ILS kategorii II w Balicach”.
//
// 1. Pobierz METAR i SPECI dla EPKK (2015-12-31 – 2026-12-26, czas UTC):
//    https://mesonet.agron.iastate.edu/cgi-bin/request/asos.py?station=EPKK&data=metar&year1=2015&month1=12&day1=31&year2=2026&month2=12&day2=26&tz=Etc/UTC&format=onlycomma&latlon=no&elev=no&missing=M&trace=T&direct=no&report_type=3&report_type=4
// 2. node scripts/research/fog-guide.mjs EPKK.csv [kolejne.csv] > src/lib/weather/artifacts/fog-guide.json
import { readFileSync } from "node:fs";

const FROM = "2016-01-01", UNTIL = "2026-12-25"; // dni czasu lokalnego, włącznie
const zone = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Warsaw", dateStyle: "short", timeStyle: "short" });
const rows = new Map();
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
    const vis = v === "CAVOK" ? 9999 : parseInt(v);
    const rvr = body.map((x) => x.match(/^R\d\d[LCR]?\/([PM]?)(\d{4})/)).filter(Boolean).map((x) => (x[1] === "M" ? +x[2] - 1 : +x[2]));
    rows.set(at, { at, day, month: +day.slice(5, 7), year: +day.slice(0, 4), hour: +time.slice(0, 2), minute: +time.slice(3),
      fog: vis < 1000 && body.some((x) => x === "FG" || x === "FZFG"), rvr: rvr.length ? Math.min(...rvr) : null });
  }
const all = [...rows.values()].sort((a, b) => a.at - b.at);
if (all.length < 180000) throw new Error(`Za mało pomiarów: ${all.length}`);
const years = 11, round = (x, n = 1) => +x.toFixed(n);
const fogDays = new Map();
for (const r of all) if (r.fog) fogDays.set(r.day, r);
const daysByMonth = Array(12).fill(0), daysByYear = {};
for (const r of fogDays.values()) { daysByMonth[r.month - 1]++; daysByYear[r.year] = (daysByYear[r.year] ?? 0) + 1; }
const share = (test) => { const s = all.filter(test); return round((100 * s.filter((r) => r.fog).length) / s.length); };
const hours = [0, 3, 5, 8, 10, 12, 14, 18, 21], winter = [10, 11, 12, 1];
// Keep only episodes bounded by a non-fog reading at each end, with no gaps over an hour.
const episodes = [];
let open = null, previous = null;
for (const r of all) {
  const gap = previous ? r.at - previous.at : Infinity;
  if (gap > 3600000 + 1) open = null;
  if (r.fog) {
    if (!open) open = { start: r.at, last: r.at, hour: r.hour, boundedStart: !!previous && !previous.fog && gap <= 3600000 + 1 };
    open.last = r.at;
  } else if (open) {
    if (open.boundedStart) episodes.push({ ...open, end: r.at, length: (r.at - open.start) / 3600000 });
    open = null;
  }
  previous = r;
}
const long = episodes.filter((e) => e.length > 1), q = (v, p) => v.sort((a, b) => a - b)[Math.floor(p * (v.length - 1))];
const night = long.filter((e) => e.hour >= 18 || e.hour < 7);
// Godzina końca liczona od północy dnia, w którym mgła miała minąć rano. 34 to 10:00 następnego dnia.
const morningEnd = night.map((e) => {
  const morning = e.hour >= 18 ? e.start + 12 * 3600000 : e.start;
  const day = zone.format(morning).slice(0, 10), [endDay, t] = zone.format(e.end).split(" ");
  return 24 * Math.round((Date.parse(endDay) - Date.parse(day)) / 86400000) + +t.slice(0, 2) + +t.slice(3) / 60;
});
const longest = long.reduce((a, b) => (b.length > a.length ? b : a));
const half = all.filter((r) => r.minute % 30 === 0 && r.rvr !== null && r.rvr < 550);
console.log(JSON.stringify({
  source: "Iowa Environmental Mesonet, EPKK METAR/SPECI", from: FROM, until: UNTIL, timezone: "Europe/Warsaw", reports: all.length,
  fogDaysPerMonth: daysByMonth.map((n) => round(n / years)), winterShareOfFogDays: round((100 * winter.reduce((n, m) => n + daysByMonth[m - 1], 0)) / fogDays.size),
  fogDaysByYear: daysByYear, hours, winterFogPercentByHour: hours.map((h) => share((r) => winter.includes(r.month) && r.hour === h)),
  monthFogPercentByHour: Array.from({ length: 12 }, (_, m) => hours.map((h) => share((r) => r.month === m + 1 && r.hour === h))),
  episodesOverHour: { count: long.length, medianHours: q(long.map((e) => e.length), 0.5), p90Hours: q(long.map((e) => e.length), 0.9),
    nightCount: night.length, nightMedianEnd: q(morningEnd, 0.5), nightEndedByNoonPercent: round((100 * morningEnd.filter((h) => h <= 12).length) / night.length, 0), nightP90End: q(morningEnd, 0.9), longestHours: longest.length, longestFrom: zone.format(longest.start), longestUntil: zone.format(longest.end) },
  rvr: { below550: half.length, from300to549: half.filter((r) => r.rvr >= 300).length, below300: half.filter((r) => r.rvr < 300).length },
}, null, 1));
