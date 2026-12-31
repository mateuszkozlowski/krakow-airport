import type { AppStats } from "./stats";

type Row = AppStats["days"][number];
const sum = (rows: Row[], key: string) => rows.reduce((a, r) => a + (r.counts[key] ?? 0), 0);
const parse = (d: string) => Date.parse(`${d}T12:00:00Z`);
const weekday = (d: string) => (new Date(parse(d)).getUTCDay() + 6) % 7;
const nf = new Intl.NumberFormat("pl-PL");
const pct = (a: number, b: number) => (b ? `${Math.round((100 * a) / b)}%` : "–");
const short = (d: string) => new Intl.DateTimeFormat("pl-PL", { day: "numeric", month: "short", timeZone: "UTC" }).format(parse(d));
const long = (d: string) => new Intl.DateTimeFormat("pl-PL", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }).format(parse(d));
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

/** Monday of an ISO week such as 2026-W53. */
function monday(week: string) {
  const [y, w] = week.split("-W").map(Number);
  const jan4 = Date.UTC(y, 0, 4, 12);
  return jan4 - ((new Date(jan4).getUTCDay() + 6) % 7) * 86400000 + (w - 1) * 7 * 86400000;
}

function chart(title: string, rows: Row[], key: string) {
  const values = rows.map((r) => r.counts[key] ?? 0), max = Math.max(...values), top = Math.max(max, 1);
  const bars = rows.map((r, i) => `<li tabindex="0" aria-label="${long(r.day)}: ${values[i]}" data-t="${long(r.day)}" data-v="${nf.format(values[i])}"><i style="height:${values[i] ? Math.max(3, (100 * values[i]) / top) : 0}%"></i></li>`).join("");
  return `<section class="ch"><header><h2>${title}</h2><p class="tip" aria-hidden="true">najwięcej: ${nf.format(max)}</p></header><ol>${bars}</ol><p class="x" aria-hidden="true"><span>${short(rows[0].day)}</span><span>${short(rows[Math.floor(rows.length / 2)].day)}</span><span>dziś</span></p></section>`;
}
function list(title: string, note: string, items: [string, number][], total?: number) {
  const top = total ?? Math.max(1, ...items.map((x) => x[1]));
  return `<section><h2>${title}</h2>${note ? `<p class="n">${note}</p>` : ""}${items.length ? `<dl class="bars">${items.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd><b>${nf.format(v)}</b>${total === undefined ? "" : `<span>${pct(v, total)}</span>`}</dd><i><u style="width:${Math.min(100, (100 * v) / (top || 1))}%"></u></i></div>`).join("")}</dl>` : `<p class="n">Jeszcze nic nie ma.</p>`}</section>`;
}
const group = (rows: Row[], prefix: string) => {
  const out = new Map<string, number>();
  for (const r of rows) for (const [k, n] of Object.entries(r.counts)) if (k.startsWith(prefix)) out.set(k.slice(prefix.length), (out.get(k.slice(prefix.length)) ?? 0) + n);
  return out;
};
const SOURCE: Record<string, string> = { glowna: "Sekcja na głównej", karta: "Karta po wybraniu godziny", menu: "Menu", stopka: "Stopka", poradnik: "Poradniki", os: "Koniec osi godzin", qr: "Kod QR", strona: "Strona aplikacji" };
const ACTION: [string, string][] = [["added", "Dodany lot"], ["removed", "Usunięty lot"], ["axis", "Przesunięta oś czasu"], ["calendar", "Otwarty kalendarz"], ["guide", "Otwarty poradnik"], ["widget", "Wejście z widżetu"], ["muted", "Wyciszony lot"]];
const ANDROID: Record<string, string> = { 26: "8.0", 27: "8.1", 28: "9", 29: "10", 30: "11", 31: "12", 32: "12L", 33: "13", 34: "14", 35: "15", 36: "16", 37: "17" };

export function statsPage({ days, returns }: AppStats) {
  const month = days.slice(-30), today = days.at(-1)!;
  const w = weekday(today.day), week = days.slice(-(w + 1)), lastWeek = days.slice(-(w + 8), -(w + 1));
  const calendar = days.filter((d) => d.day.slice(0, 7) === today.day.slice(0, 7));
  const daily = sum(month, "day"), files = group(month, "file:"), versions = group(week, "version:"), androids = group(month, "android:");
  const state = group(month, "flights:"), has = (k: string) => sum(month, `has:${k}`);
  const sent = sum(month, "did:sentEvening") + sum(month, "did:sentChange"), opened = sum(month, "did:opened");
  const tile = (name: string, value: number, note: string) => `<div><dt>${name}</dt><dd>${nf.format(value)}</dd><p>${note}</p></div>`;
  const now = parse(today.day);
  const cohorts = [...new Set(Object.keys(returns).map((k) => k.split(":")[0]))].sort().reverse().slice(0, 10).map((c) => {
    const start = monday(c), n = returns[`${c}:0`] ?? 0;
    // A share is shown only when the whole week of installations has had its chance to come back.
    const cell = (k: string, after: number) => `<td>${now < start + after * 86400000 ? "za wcześnie" : `${pct(returns[`${c}:${k}`] ?? 0, n)} <small>${returns[`${c}:${k}`] ?? 0}</small>`}</td>`;
    return `<tr><th scope="row">${short(new Date(start).toISOString().slice(0, 10))} – ${short(new Date(start + 6 * 86400000).toISOString().slice(0, 10))}</th><td>${n}</td>${cell("1", 8)}${cell("7", 20)}${cell("30", 66)}</tr>`;
  }).join("");
  const sorted = (m: Map<string, number>) => [...m].sort((a, b) => b[1] - a[1]);
  return `<!DOCTYPE html><html lang="pl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>Statystyki aplikacji | KRK.flights</title><style>
@font-face{font-family:Geist;src:url(/claude-preview/fonts/GeistVF.woff) format("woff");font-weight:100 900}@font-face{font-family:"Space Grotesk";src:url(/claude-preview/fonts/SpaceGrotesk-Variable.ttf) format("truetype");font-weight:300 700}
:root{color-scheme:dark;--bg:#0c1727;--card:#14243a;--ink:#eaf0f8;--soft:#b4c6d8;--line:#d5e8f521;--mint:#38a899}*{box-sizing:border-box;min-width:0}body{margin:0;background:var(--bg);color:var(--ink);font:400 16px/1.45 Geist,Arial,sans-serif}main{max-width:1120px;margin:auto;padding:28px 20px 60px;display:grid;gap:16px}h1,h2,p,dl,dd,ol{margin:0;padding:0}h1{font:500 32px/1.15 "Space Grotesk",Geist,sans-serif;letter-spacing:-.03em}h2{font-size:16px;font-weight:600}.n{color:var(--soft);font-size:14px;margin-top:2px;text-wrap:pretty}
.tiles{display:grid;grid-template-columns:repeat(2,1fr);gap:16px}.tiles div,section{background:var(--card);border-radius:20px;padding:20px}.tiles dt{font-size:14px;color:var(--soft)}.tiles dd{font:500 40px/1.15 "Space Grotesk",Geist,sans-serif;letter-spacing:-.03em;margin-top:4px}.tiles p{font-size:14px;color:var(--soft)}
.two{display:grid;gap:16px}.ch header{display:flex;justify-content:space-between;gap:16px;align-items:baseline}.tip{font-size:14px;color:var(--soft);text-align:right}.ch ol{list-style:none;display:flex;height:150px;margin-top:16px;border-bottom:1px solid var(--line)}.ch li{flex:1;display:flex;align-items:flex-end;justify-content:center;padding:0 1px;outline-offset:-2px}.ch i{display:block;width:100%;max-width:22px;background:var(--mint);border-radius:4px 4px 0 0}.ch li:hover i,.ch li:focus-visible i{background:#7de7d4}.x{display:flex;justify-content:space-between;font-size:13px;color:var(--soft);margin-top:6px}
.bars{margin-top:14px;display:grid;gap:12px}.bars div{display:grid;grid-template-columns:1fr auto;gap:4px 16px}.bars dd{display:flex;gap:12px;font-variant-numeric:tabular-nums}.bars b{font-weight:600}.bars span{color:var(--soft);width:42px;text-align:right}.bars i{grid-column:1/-1;height:6px;border-radius:3px;background:#d5e8f512}.bars u{display:block;height:100%;border-radius:3px;background:var(--mint)}
.tb{overflow-x:auto;margin-top:12px}table{width:100%;border-collapse:collapse;font-size:15px;font-variant-numeric:tabular-nums}th,td{padding:11px 16px 11px 0;text-align:left;border-top:1px solid var(--line);white-space:nowrap;font-weight:400}thead th{color:var(--soft);font-size:14px;border:0}small{color:var(--soft);margin-left:4px;font-size:13px}summary{cursor:pointer;min-height:44px;display:flex;align-items:center}
@media(min-width:760px){.tiles{grid-template-columns:repeat(4,1fr)}.two{grid-template-columns:1fr 1fr}main{padding-top:44px}}
</style></head><body><main><div><h1>Aplikacja na Androida</h1><p class="n">Liczę tylko osoby, które zgodziły się na statystyki. Pobrania liczę wszystkie.</p></div>
<dl class="tiles">${tile("Osoby dziś", today.counts.day ?? 0, `wczoraj ${nf.format(days.at(-2)?.counts.day ?? 0)}`)}${tile("W tym tygodniu", sum(week, "week"), `cały poprzedni: ${nf.format(sum(lastWeek, "week"))}`)}${tile("W tym miesiącu", sum(calendar, "month"), "od pierwszego dnia miesiąca")}${tile("Zainstalowana", sum(lastWeek, "alive") || sum(week, "alive"), sum(lastWeek, "alive") ? "telefony w poprzednim tygodniu" : "telefony w tym tygodniu")}</dl>
<div class="two">${chart("Osoby dziennie, 30 dni", month, "day")}${chart("Nowe instalacje dziennie, 30 dni", month, "fresh")}</div>
<section><h2>Czy ludzie wracają</h2><p class="n">Według tygodnia instalacji: ile osób otworzyło aplikację następnego dnia, po 7–13 dniach i po 30–59 dniach.</p>${cohorts ? `<div class="tb"><table><thead><tr><th>Instalacja</th><th>Osoby</th><th>Następny dzień</th><th>Po tygodniu</th><th>Po miesiącu</th></tr></thead><tbody>${cohorts}</tbody></table></div>` : '<p class="n">Jeszcze nic nie ma.</p>'}</section>
<div class="two">${list("Powiadomienia, 30 dni", sent ? `Otwarte: ${pct(opened, sent)}` : "", [["Podsumowania dzień przed lotem", sum(month, "did:sentEvening")], ["Zmiany prognozy", sum(month, "did:sentChange")], ["Otwarte powiadomienia", opened]])}
${list("Co robią w aplikacji, 30 dni", "", ACTION.map(([k, name]) => [name, sum(month, `did:${k}`)] as [string, number]).sort((a, b) => b[1] - a[1]))}
${list("Zapisane loty, 30 dni", "Udział dziennych wejść. Kto wchodzi częściej, liczy się więcej razy.", [["Bez lotów", state.get("0") ?? 0], ["1 lot", state.get("1") ?? 0], ["2–5 lotów", state.get("2") ?? 0], ["6 lub więcej", state.get("3") ?? 0]], daily)}
${list("Ustawienia, 30 dni", "Udział dziennych wejść.", [["Powiadomienia dozwolone w telefonie", has("allowed")], ["Podsumowanie włączone", has("evening")], ["Zmiany prognozy włączone", has("changes")], ["Widżet na ekranie", has("widget")]], daily)}
${list("Pobrania pliku, 30 dni", "Skąd kliknięto. Kto pobierze dwa razy, liczy się dwa razy.", sorted(files).map(([k, n]) => [SOURCE[k] ?? k, n]))}
${list("Wersje aplikacji, ten tydzień", "Numer wersji w kodzie.", sorted(versions))}
${list("Android, 30 dni", "", sorted(androids).map(([k, n]) => [ANDROID[k] ? `Android ${ANDROID[k]}` : `API ${k}`, n]))}</div>
<section><details><summary>Dzień po dniu</summary><div class="tb"><table><thead><tr><th>Dzień</th><th>Osoby</th><th>Nowe instalacje</th><th>Pobrania</th><th>Dodane loty</th></tr></thead><tbody>${[...month].reverse().map((r) => `<tr><th scope="row">${short(r.day)}</th><td>${r.counts.day ?? 0}</td><td>${r.counts.fresh ?? 0}</td><td>${[...group([r], "file:").values()].reduce((a, b) => a + b, 0)}</td><td>${r.counts["did:added"] ?? 0}</td></tr>`).join("")}</tbody></table></div></details></section>
</main><script>document.querySelectorAll(".ch").forEach(c=>{const t=c.querySelector(".tip"),o=t.textContent;const on=e=>{const l=e.target.closest("li");if(l)t.textContent=l.dataset.t+": "+l.dataset.v};c.addEventListener("pointerover",on);c.addEventListener("focusin",on);c.addEventListener("pointerleave",()=>t.textContent=o);c.addEventListener("focusout",()=>t.textContent=o)})</script></body></html>`;
}
