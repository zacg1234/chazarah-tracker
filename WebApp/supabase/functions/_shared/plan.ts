// Decides which phones get the Sunday reminder right now. No database or network calls here: the data comes
// in through `deps`, so the same code is used by the function and by the tests.
import { findYearForDate, localParts, minutesOwedNow, type SessionRow, type Year } from './owed.ts';

export type TokenRow = { Token: string; UserId: string; TimeZone: string; LastSentOn: string | null; Platform?: string | null };

export type Deps = {
  getYears: () => Promise<Year[]>;
  getWeeklyObligation: (userId: string, yearId: number) => Promise<number | null>;
  getSessions: (userId: string, yearId: number) => Promise<SessionRow[]>;
};

export type Send = { token: string; userId: string; owed: number; localDate: string; platform?: string | null };
export type Skip = { token: string; reason: string };

// Every Sunday, starting at 9:00 phone time. The function runs every 15 minutes, so a phone is picked up on
// the first run at or after 9:00 (and still the same morning if a run is missed); LastSentOn keeps it to one.
export const SEND_FROM_HOUR = 9;
export const SEND_UNTIL_HOUR = 12; // exclusive: after this the Sunday is skipped rather than sent at lunchtime

export async function planReminders(tokens: TokenRow[], now: Date, deps: Deps): Promise<{ send: Send[]; skipped: Skip[] }> {
  const send: Send[] = [];
  const skipped: Skip[] = [];
  let years: Year[] | null = null;
  const owedCache = new Map<string, number | null>(); // one calculation per user per local date, not per phone

  for (const t of tokens) {
    let local: ReturnType<typeof localParts>;
    try { local = localParts(now, t.TimeZone); } catch { skipped.push({ token: t.Token, reason: 'unknown time zone' }); continue; }
    if (local.weekday !== 'Sun') { skipped.push({ token: t.Token, reason: 'not Sunday there' }); continue; }
    if (local.hour < SEND_FROM_HOUR || local.hour >= SEND_UNTIL_HOUR) { skipped.push({ token: t.Token, reason: 'outside 9-12 there' }); continue; }
    if (t.LastSentOn === local.date) { skipped.push({ token: t.Token, reason: 'already sent today' }); continue; }

    const key = `${t.UserId}|${local.date}`;
    if (!owedCache.has(key)) {
      // One person's failed lookup must not stop everyone else's reminder; they are retried on the next run
      try {
        years ??= await deps.getYears();
        const year = findYearForDate(years, local.date);
        let owed: number | null = null;
        if (year) {
          const weekly = await deps.getWeeklyObligation(t.UserId, year.JewishYear);
          if (weekly !== null) owed = minutesOwedNow(weekly, year, await deps.getSessions(t.UserId, year.JewishYear), local.date);
        }
        owedCache.set(key, owed);
      } catch (e) {
        console.error('Could not work out the minutes owed for', t.UserId, e);
        skipped.push({ token: t.Token, reason: 'lookup failed' });
        continue;
      }
    }
    const owed = owedCache.get(key);
    if (owed === null || owed === undefined) { skipped.push({ token: t.Token, reason: 'no obligation for the current year' }); continue; }
    if (owed <= 0) { skipped.push({ token: t.Token, reason: 'not behind' }); continue; }
    send.push({ token: t.Token, userId: t.UserId, owed, localDate: local.date, platform: t.Platform });
  }
  return { send, skipped };
}

// The title carries the number on purpose: it is the first and boldest line of any notification, and the one
// thing the phone's own styling can't make bigger. Android adds the red accent and hourglass (app config).
export function reminderMessage(owed: number) {
  return {
    title: `🚨 ${owed} MINUTE${owed === 1 ? '' : 'S'} BEHIND`,
    body: 'Open the app to start catching up!',
  };
}
