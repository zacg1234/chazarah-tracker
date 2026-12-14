-- Phone push tokens, for the Sunday "you're behind" reminder.
-- NOT RUN YET. Run once in the Supabase SQL editor when the reminder goes live.
--
-- The app registers its Expo push token here after login (utils/pushToken.tsx). The sunday-reminder
-- function (WebApp/supabase/functions/sunday-reminder) reads this table with the service role, works out
-- who owes minutes at 9am in each phone's own time zone, and sends the push.
--
-- Like TblProfile, nothing here is writable directly: rows are only written by the two functions below.

begin;

create table if not exists public."TblPushToken" (
  "Token"      text primary key,                                     -- ExponentPushToken[...], one per install
  "UserId"     uuid not null references auth.users(id) on delete cascade,
  "Platform"   text,                                                 -- 'ios' | 'android'
  "TimeZone"   text not null default 'UTC',                          -- IANA name from the phone, e.g. America/Chicago
  "LastSentOn" date,                                                 -- local date of the last Sunday reminder sent to this phone
  "UpdatedAt"  timestamptz not null default now()
);
create index if not exists "TblPushToken_UserId_idx" on public."TblPushToken" ("UserId");

alter table public."TblPushToken" enable row level security;
-- No policies on purpose: the app uses the functions below, the reminder function uses the service role.

-- Called by the app after login. A token that was last used by another account (shared phone) moves to
-- the current one, and keeps its LastSentOn so the same Sunday is never sent twice.
create or replace function public.register_push_token(p_token text, p_platform text, p_timezone text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  if p_token is null or p_token = '' then raise exception 'Missing token'; end if;
  insert into "TblPushToken" ("Token", "UserId", "Platform", "TimeZone", "UpdatedAt")
  values (p_token, auth.uid(), p_platform, coalesce(nullif(p_timezone, ''), 'UTC'), now())
  on conflict ("Token") do update
    set "UserId" = auth.uid(), "Platform" = excluded."Platform",
        "TimeZone" = excluded."TimeZone", "UpdatedAt" = now();
end $$;

-- Called by the app on logout so the next person on the phone doesn't get the previous user's reminders
create or replace function public.unregister_push_token(p_token text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  delete from "TblPushToken" where "Token" = p_token and "UserId" = auth.uid();
end $$;

revoke execute on function public.register_push_token(text, text, text) from public, anon;
revoke execute on function public.unregister_push_token(text)          from public, anon;
grant  execute on function public.register_push_token(text, text, text) to authenticated;
grant  execute on function public.unregister_push_token(text)          to authenticated;

commit;

-- ---------------------------------------------------------------------------------------------------
-- LATER, when the function is deployed: have Supabase call it every 15 minutes. It only sends to phones
-- where it is Sunday and 9:00-11:59 local time and nothing was sent yet today, so extra runs are harmless.
-- Fill in <project-ref> and <CRON_SECRET> (the same secret you set on the function), then run:
--
--   create extension if not exists pg_cron;
--   create extension if not exists pg_net;
--   select cron.schedule('sunday-reminder', '*/15 * * * *', $$
--     select net.http_post(
--       url     := 'https://<project-ref>.supabase.co/functions/v1/sunday-reminder',
--       headers := '{"Content-Type":"application/json","x-cron-secret":"<CRON_SECRET>"}'::jsonb,
--       body    := '{}'::jsonb);
--   $$);
--
-- To stop it:  select cron.unschedule('sunday-reminder');
-- ---------------------------------------------------------------------------------------------------
