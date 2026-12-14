// Sunday "you're behind" reminder. NOT DEPLOYED YET.
//
// Called every 15 minutes by Supabase (see the end of WebApp/supabase/push_tokens.sql). For every registered
// phone where it is now Sunday 9:00-11:59 local time and nothing was sent today, it works out the owed minutes
// (_shared/owed.ts) and, only if the user is behind, sends a push through Expo. The decisions live in
// _shared/plan.ts; this file is only the database and network plumbing.
//
// Deploy (after running push_tokens.sql):
//   supabase secrets set CRON_SECRET=<a long random string>
//   supabase functions deploy sunday-reminder --no-verify-jwt
// --no-verify-jwt is needed because the cron call carries x-cron-secret, not a user login. The anon key is
// public, so without the secret check anyone could trigger sends.
//
// Test without sending anything:  POST .../sunday-reminder?dry_run=1  (with the x-cron-secret header)
//   Add &at=2026-12-13T15:05:00Z to pretend it is that moment.
//
// Optional secret: EXPO_ACCESS_TOKEN, only if "enhanced push security" is turned on for the Expo project.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { planReminders, reminderMessage, type Deps, type TokenRow } from '../_shared/plan.ts';

const EXPO_PUSH_URL = 'https://exp.host/--/api/v2/push/send';
const CHANNEL_ID = 'behind-urgent'; // the Android channel the app creates (utils/pushToken.tsx)
// The black-and-gold app icon, shown full colour as the large icon on Android (the small status-bar icon has to be a
// one-colour silhouette on every Android phone). Hosted by the web app: WebApp/public/notification-icon.png. If it can't
// be downloaded the notification simply shows without it. iOS already shows the app icon by itself.
const ICON_URL = 'https://chazarahtracker.com/notification-icon.png';

Deno.serve(async (req) => {
  const secret = Deno.env.get('CRON_SECRET');
  if (!secret || req.headers.get('x-cron-secret') !== secret) return new Response('Unauthorized', { status: 401 });

  const url = new URL(req.url);
  const dryRun = url.searchParams.get('dry_run') === '1';
  const at = url.searchParams.get('at');
  const now = at ? new Date(at) : new Date();
  if (isNaN(now.getTime())) return new Response('Bad "at" value', { status: 400 });

  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);

  // Supabase caps a response at 1000 rows whatever the limit asked for, so page through
  const tokens: TokenRow[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await db.from('TblPushToken').select('Token, UserId, TimeZone, LastSentOn, Platform')
      .order('Token').range(from, from + 999);
    if (error) return new Response(`Could not read tokens: ${error.message}`, { status: 500 });
    tokens.push(...(data as TokenRow[]));
    if (data.length < 1000) break;
  }

  const deps: Deps = {
    getYears: async () => {
      const { data, error } = await db.from('TblYear').select('JewishYear, StartDate, EndDate').order('JewishYear', { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
    getWeeklyObligation: async (userId, yearId) => {
      const { data, error } = await db.from('TblObligation').select('ObligationPerWeek')
        .eq('UserId', userId).eq('YearId', yearId).maybeSingle();
      if (error) throw error;
      return data?.ObligationPerWeek ?? null;
    },
    getSessions: async (userId, yearId) => {
      // Past PostgREST's 1000-row default, so page through (a year is a few hundred rows at most per person)
      const rows: { SessionLength: number; SessionStartTime: string }[] = [];
      for (let from = 0; ; from += 1000) {
        const { data, error } = await db.from('TblSession').select('SessionLength, SessionStartTime')
          .eq('UserId', userId).eq('YearId', yearId).order('SessionId').range(from, from + 999);
        if (error) throw error;
        rows.push(...(data ?? []));
        if (!data || data.length < 1000) break;
      }
      return rows;
    },
  };

  const { send, skipped } = await planReminders(tokens, now, deps);
  if (dryRun) {
    return Response.json({ dryRun: true, now: now.toISOString(), wouldSend: send, skipped: skipped.length });
  }

  let sent = 0;
  const dead: string[] = [];
  for (let i = 0; i < send.length; i += 100) { // Expo takes up to 100 messages per request
    const batch = send.slice(i, i + 100);
    const res = await fetch(EXPO_PUSH_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        ...(Deno.env.get('EXPO_ACCESS_TOKEN') ? { Authorization: `Bearer ${Deno.env.get('EXPO_ACCESS_TOKEN')}` } : {}),
      },
      body: JSON.stringify(batch.map((s) => ({
        to: s.token, sound: 'default', priority: 'high', channelId: CHANNEL_ID, data: { type: 'behind' }, ...reminderMessage(s.owed),
        ...(s.platform === 'android' ? { richContent: { image: ICON_URL } } : {}),
      }))),
    });
    if (!res.ok) { console.error('Expo push request failed', res.status, await res.text()); continue; } // retried next run
    const { data: tickets } = await res.json();
    for (let j = 0; j < batch.length; j++) {
      const ticket = tickets?.[j];
      if (ticket?.status === 'ok') {
        sent++;
        await db.from('TblPushToken').update({ LastSentOn: batch[j].localDate }).eq('Token', batch[j].token);
      } else if (ticket?.details?.error === 'DeviceNotRegistered') {
        dead.push(batch[j].token); // app was uninstalled: stop sending to it
      } else {
        console.error('Push rejected', batch[j].token, JSON.stringify(ticket));
      }
    }
  }
  if (dead.length) await db.from('TblPushToken').delete().in('Token', dead);

  return Response.json({ now: now.toISOString(), sent, removed: dead.length, skipped: skipped.length });
});
