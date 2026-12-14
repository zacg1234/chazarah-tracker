// "How many minutes is this person behind in the current quarter?"
// A copy of the app's math (utils/yearutils.tsx, utils/dateutil.tsx, utils/obligationutil.tsx), kept in sync by
// hand: if the quarter or owed rules change in the app, change them here too. Pure code, no I/O, so it runs
// the same in the Supabase function (Deno) and in Node for tests.

export type Year = { JewishYear: number; StartDate: string; EndDate: string };
export type SessionRow = { SessionLength: number; SessionStartTime: string };

const pad = (n: number) => n.toString().padStart(2, '0');
const DAY_MS = 24 * 60 * 60 * 1000;

// 'YYYY-MM-DD' or 'YYYY-MM-DD[ T]HH:mm:ss' as local (naive) time, like the app
export function parseLocal(value: string): Date {
  const m = /^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2})(?::(\d{2}))?(?:\.\d+)?)?$/.exec(value.trim());
  if (!m) return new Date(value);
  return new Date(+m[1], +m[2] - 1, +m[3], +(m[4] ?? 0), +(m[5] ?? 0), +(m[6] ?? 0));
}

function endOfDay(date: Date): Date {
  const d = new Date(date);
  d.setHours(23, 59, 59, 0);
  return d;
}

export function toDateString(d: Date) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function toLocalTimestamp(d: Date) {
  return `${toDateString(d)} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

// Calendar days from startDate through endDate inclusive, as weeks (can be fractional)
function getWeeksBetween(startDate: string, endDate: string): number {
  const start = parseLocal(startDate);
  const end = parseLocal(endDate);
  if (isNaN(start.getTime()) || isNaN(end.getTime()) || end < start) return 0;
  const startDay = Date.UTC(start.getFullYear(), start.getMonth(), start.getDate());
  const endDay = Date.UTC(end.getFullYear(), end.getMonth(), end.getDate());
  return (Math.round((endDay - startDay) / DAY_MS) + 1) / 7;
}

// The year's first counted day is the day after StartDate
function getYearFirstDay(year: Year): Date {
  const d = parseLocal(year.StartDate);
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() + 1);
  return d;
}

// [start, end, index] for each of the year's four quarters; leftover days go to the last one
export function getQuartersForYear(year: Year): [string, string, number][] {
  const startDay = getYearFirstDay(year);
  const endDay = parseLocal(year.EndDate);
  endDay.setHours(0, 0, 0, 0);
  if (isNaN(startDay.getTime()) || isNaN(endDay.getTime()) || endDay <= startDay) return [];

  const days = Math.round((endDay.getTime() - startDay.getTime()) / DAY_MS) + 1;
  const daysPerQuarter = Math.floor(days / 4);

  const quarters: [string, string, number][] = [];
  const current = new Date(startDay);
  for (let i = 0; i < 4; i++) {
    const qStart = new Date(current);
    qStart.setHours(0, 0, 1, 0);
    const qEnd = new Date(current);
    qEnd.setDate(qEnd.getDate() + (i === 3 ? days - 3 * daysPerQuarter : daysPerQuarter) - 1);
    quarters.push([toLocalTimestamp(qStart), toLocalTimestamp(endOfDay(qEnd)), i + 1]);
    current.setTime(qEnd.getTime());
    current.setDate(current.getDate() + 1);
    current.setHours(0, 0, 0, 0);
  }
  return quarters;
}

// The year that contains the given local date ('YYYY-MM-DD'), if any. Years share their boundary day (one ends
// on the day the next starts), and the app then takes the newer one, so look newest first whatever the order given.
export function findYearForDate(years: Year[], todayStr: string): Year | undefined {
  const today = parseLocal(`${todayStr} 12:00:00`);
  return [...years].sort((a, b) => b.JewishYear - a.JewishYear).find((y) =>
    !!y.StartDate && !!y.EndDate && parseLocal(y.StartDate) <= today && today <= endOfDay(parseLocal(y.EndDate)));
}

// Minutes still owed for the current quarter as of todayStr (the same number as the app's "Minutes owed"
// card): positive = behind, zero or negative = caught up or ahead. null if the quarter hasn't started.
export function minutesOwedNow(weeklyObligation: number, year: Year, sessions: SessionRow[], todayStr: string): number | null {
  const started = getQuartersForYear(year).filter((q) => todayStr >= q[0].slice(0, 10));
  const current = started[started.length - 1];
  if (!current) return null;

  const startDate = current[0].slice(0, 10);
  const endDate = current[1].slice(0, 10);
  const effectiveEnd = todayStr > endDate ? endDate : todayStr;

  const from = parseLocal(`${startDate} 00:00:00`);
  const to = parseLocal(`${effectiveEnd} 23:59:59`);
  const totalMs = sessions.reduce((sum, s) => {
    const d = s.SessionStartTime ? parseLocal(s.SessionStartTime) : new Date(NaN);
    return !isNaN(d.getTime()) && d >= from && d <= to ? sum + s.SessionLength : sum;
  }, 0);

  const chazered = Math.floor(totalMs / 60000);
  const owed = weeklyObligation * getWeeksBetween(startDate, effectiveEnd);
  return Math.ceil(owed - chazered);
}

// The local date/weekday/hour on a phone in the given IANA time zone. Throws for a time zone it doesn't know:
// guessing (say, UTC) could send a reminder in the middle of someone's night.
export function localParts(now: Date, timeZone: string): { date: string; weekday: string; hour: number } {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone, year: 'numeric', month: '2-digit', day: '2-digit', weekday: 'short', hour: '2-digit', hourCycle: 'h23',
  }).formatToParts(now);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? '';
  return { date: `${get('year')}-${get('month')}-${get('day')}`, weekday: get('weekday'), hour: parseInt(get('hour'), 10) };
}
