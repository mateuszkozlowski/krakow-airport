import { createHmac } from "node:crypto";
import { storage } from "../cache";

/**
 * Counters for the Android app. Only sums are stored: no phone or user id, no IP address,
 * no flights. The phone itself knows whether it is its first visit today, this week or this month.
 */
const DAY = 86400000;
const KEEP_SECONDS = 760 * 86400;
const day = (t: number) => new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Warsaw" }).format(t);
const dayKey = (d: string) => `krk:app:dzien:${d}`;
const RETURNS = "krk:app:powroty";
const returnKey = (week: string) => `${RETURNS}:${week}`;

/** ISO week for a UTC date, including the ISO year at year boundaries. */
const isoWeek = (time: number) => {
  const date = new Date(time);
  date.setUTCHours(12, 0, 0, 0);
  date.setUTCDate(date.getUTCDate() + 4 - (date.getUTCDay() || 7));
  const year = date.getUTCFullYear();
  const week = Math.ceil(((date.getTime() - Date.UTC(year, 0, 1, 12)) / DAY + 1) / 7);
  return `${year}-W${String(week).padStart(2, "0")}`;
};

export const ACTIONS = ["added", "removed", "calendar", "axis", "guide", "sentEvening", "sentChange", "opened", "muted", "widget"] as const;
export const SOURCES = ["glowna", "karta", "menu", "stopka", "poradnik", "os", "qr", "strona"] as const;
const FIRST = ["day", "week", "month", "alive"] as const;
const BACK = ["1", "7", "30"] as const;

type Counts = Record<string, number>;
export type Ping = { counts: Counts; returns: Counts };

const isObject = (x: unknown): x is Record<string, unknown> => !!x && typeof x === "object" && !Array.isArray(x);
const whole = (x: unknown, min: number, max: number): x is number => Number.isInteger(x) && (x as number) >= min && (x as number) <= max;

/** Only known fields and small numbers pass. Anything else is refused as a whole. */
export function readPing(body: unknown): Ping | null {
  if (!isObject(body) || !whole(body.version, 1, 9999) || !whole(body.android, 23, 99)) return null;
  const first = body.first ?? [];
  if (!Array.isArray(first) || first.length > FIRST.length || new Set(first).size !== first.length || !first.every((x) => FIRST.includes(x))) return null;
  const counts: Counts = {}, returns: Counts = {};
  for (const x of first) counts[x] = 1;
  if (first.includes("day")) {
    counts[`version:${body.version}`] = 1;
    counts[`android:${body.android}`] = 1;
  }
  if (body.state !== undefined) {
    const s = body.state;
    if (!isObject(s) || !first.includes("day") || !whole(s.flights, 0, 3)) return null;
    for (const k of ["allowed", "widget", "evening", "changes"]) if (typeof s[k] !== "boolean") return null;
    counts[`flights:${s.flights}`] = 1;
    for (const k of ["allowed", "widget", "evening", "changes"]) if (s[k]) counts[`has:${k}`] = 1;
  }
  const did = body.did ?? {};
  if (!isObject(did)) return null;
  for (const [k, n] of Object.entries(did)) {
    if (!ACTIONS.includes(k as (typeof ACTIONS)[number]) || !whole(n, 1, 50)) return null;
    counts[`did:${k}`] = n;
  }
  if (body.cohort !== undefined) {
    if (typeof body.cohort !== "string" || !/^20\d\d-W(0[1-9]|[1-4]\d|5[0-3])$/.test(body.cohort)) return null;
    if (body.fresh === true) { counts.fresh = 1; returns[`${body.cohort}:0`] = 1; }
    if (body.back !== undefined) {
      if (!BACK.includes(body.back as (typeof BACK)[number])) return null;
      returns[`${body.cohort}:${body.back}`] = 1;
    }
  }
  return Object.keys(counts).length + Object.keys(returns).length ? { counts, returns } : null;
}

const ADD = `local n=tonumber(ARGV[1])
for i=0,n-1 do redis.call('HINCRBY',KEYS[1],ARGV[2+i*2],ARGV[3+i*2]) end
if n>0 then redis.call('EXPIRE',KEYS[1],${KEEP_SECONDS}) end
for i=2+n*2,#ARGV,2 do redis.call('HINCRBY',KEYS[2],ARGV[i],ARGV[i+1]) end
if #ARGV>1+n*2 and redis.call('TTL',KEYS[2])<0 then redis.call('EXPIRE',KEYS[2],${KEEP_SECONDS}) end
return 1`;
const pairs = (c: Counts) => Object.entries(c).flatMap(([k, n]) => [k, n]);

export async function addPing(p: Ping, now = Date.now(), store: typeof storage = storage) {
  const week = Object.keys(p.returns)[0]?.split(":")[0] ?? isoWeek(now);
  const returns = Object.fromEntries(Object.entries(p.returns).map(([key, value]) => [key.slice(week.length + 1), value]));
  await store("EVAL", ADD, 2, dayKey(day(now)), returnKey(week), Object.keys(p.counts).length, ...pairs(p.counts), ...pairs(returns));
}
export const addDownload = (source: string | null, now = Date.now(), store: typeof storage = storage) =>
  addPing({ counts: { [`file:${SOURCES.includes(source as (typeof SOURCES)[number]) ? source : "strona"}`]: 1 }, returns: {} }, now, store);

/** Stops one address from inflating the numbers. The hash cannot be turned back into an address and is gone after an hour. */
export async function mayCount(ip: string, now = Date.now(), store: typeof storage = storage) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const hash = createHmac("sha256", secret).update(`${Math.floor(now / 3600000)}:${ip}`).digest("hex").slice(0, 24);
  const n = await store<number>("EVAL", "local n=redis.call('INCR',KEYS[1]) if n==1 then redis.call('EXPIRE',KEYS[1],3600) end return n", 1, `krk:app:limit:${hash}`);
  return n <= 60;
}

const toCounts = (flat: unknown): Counts => {
  const out: Counts = {};
  if (Array.isArray(flat)) for (let i = 0; i + 1 < flat.length; i += 2) out[String(flat[i])] = Number(flat[i + 1]) || 0;
  return out;
};
export type AppStats = { days: { day: string; counts: Counts }[]; returns: Counts };
export async function readStats(length = 91, now = Date.now(), store: typeof storage = storage): Promise<AppStats> {
  const noon = Date.parse(`${day(now)}T12:00:00Z`);
  const days = Array.from({ length }, (_, i) => day(noon - (length - 1 - i) * DAY));
  const weeks = [...new Set(Array.from({ length: Math.ceil(760 / 7) + 1 }, (_, i) => isoWeek(noon - i * 7 * DAY)))];
  const rows = await store<unknown[]>("EVAL", "local o={} for i,k in ipairs(KEYS) do o[i]=redis.call('HGETALL',k) end return o", length + weeks.length, ...days.map(dayKey), ...weeks.map(returnKey));
  const returns: Counts = {};
  weeks.forEach((week, i) => {
    for (const [period, count] of Object.entries(toCounts(rows[length + i]))) returns[`${week}:${period}`] = count;
  });
  return { days: days.map((d, i) => ({ day: d, counts: toCounts(rows[i]) })), returns };
}
