-- Dec 13 2026 — account security pass (xkckvrbxaessudolxhte).
-- Shaun asked for the leftover Coda data to be taken out of the app and kept
-- for later (chat, Dec 13).
--
-- STATUS, CHECKED AGAINST THE LIVE DATABASE ON DEC 15 2026:
--   Section 1  APPLIED  (migration lock_spotlight_credit_functions_to_service_role, Dec 14).
--   Section 2  NOT APPLIED. There is no coda_archive schema; the Coda tables
--              are still in public with their "anyone can read" policies.
--   Section 3  NOT APPLIED. "public profiles readable" and "anyone reads
--              studios" are still in place.
--   The JSON backup this file used to say was in Shaun's RoutineX folder
--   (coda-backup-2026-12-13) is not there. Export one before running 2 and 3.
-- An earlier version of this header said all of it was applied. It was not.
--
-- ORDER MATTERS: run sections 2 and 3 only once the code that stopped reading
-- these tables (PR #33) is live on routinex.org, or the leftover Coda pages
-- start returning errors.
--
-- Why: Coda (the social platform) was deleted from the site Aug 24 2026 but its
-- tables stayed in the public schema with "anyone can read" policies, so anyone
-- holding the public key can read the profiles table (handle, display name,
-- age tier, referral code), the posts, and every studio's invite code. Nothing
-- is dropped here: the tables are moved, intact, to a schema the API does not
-- expose.

-- ── 1. Spotlight credit functions: server only ──────────────────────────────
-- Migration: lock_spotlight_credit_functions_to_service_role
revoke execute on function public.spotlight_grant(uuid, integer) from public, anon, authenticated;
revoke execute on function public.spotlight_consume(uuid) from public, anon, authenticated;
grant execute on function public.spotlight_grant(uuid, integer) to service_role;
grant execute on function public.spotlight_consume(uuid) to service_role;

-- ── 2. Coda tables out of the public API ────────────────────────────────────
-- Migration: archive_coda_tables_and_close_public_reads
create schema if not exists coda_archive;
comment on schema coda_archive is
  'Coda social platform tables, archived Dec 13 2026. Not exposed by the API. Undo: alter table coda_archive.<t> set schema public.';
revoke all on schema coda_archive from public, anon, authenticated;

-- The only policy on a live table that read Coda data. No video ever had a
-- visibility row (0 of 352), so it never matched; owner + service policies stay.
drop policy if exists "video visibility" on public.videos;

alter table public.achievements              set schema coda_archive;
alter table public.aura_catalog              set schema coda_archive;
alter table public.blocks                    set schema coda_archive;
alter table public.choreographers            set schema coda_archive;
alter table public.claim_requests            set schema coda_archive;
alter table public.comments                  set schema coda_archive;
alter table public.competition_checkins      set schema coda_archive;
alter table public.competition_threads       set schema coda_archive;
alter table public.conversation_participants set schema coda_archive;
alter table public.conversations             set schema coda_archive;
alter table public.dance_bonds               set schema coda_archive;
alter table public.feed_audit                set schema coda_archive;
alter table public.follows                   set schema coda_archive;
alter table public.message_reactions         set schema coda_archive;
alter table public.messages                  set schema coda_archive;
alter table public.post_reactions            set schema coda_archive;
alter table public.post_views                set schema coda_archive;
alter table public.posts                     set schema coda_archive;
alter table public.reach_floor_queue         set schema coda_archive;
alter table public.reports                   set schema coda_archive;
alter table public.routine_choreographers    set schema coda_archive;
alter table public.thread_messages           set schema coda_archive;
alter table public.visibility_settings       set schema coda_archive;

-- Definer views that read profiles and referrals past row security.
alter view public.reach_today       set schema coda_archive;
alter view public.v_public_profiles set schema coda_archive;
alter view public.v_referral_stats  set schema coda_archive;

revoke all on all tables in schema coda_archive from public, anon, authenticated;

-- ── 3. Tables that stay because the live app uses them ──────────────────────
-- profiles: the navbar and login redirect read the signed-in user's own row.
drop policy if exists "public profiles readable" on public.profiles;
create policy "Users read own profile" on public.profiles
  for select using (auth.uid() = user_id);

-- studios: the Studio product reads it as a member/owner or with the service
-- role. The open policy only served the Coda studio page and exposed invite_code.
drop policy if exists "anyone reads studios" on public.studios;

-- Coda-only helper functions: no longer callable from the API.
do $$
declare f record;
begin
  for f in
    select p.oid::regprocedure as sig
    from pg_proc p
    where p.pronamespace = 'public'::regnamespace
      and p.proname in ('can_view_item', 'is_blocked', 'is_blocked_between',
                        'open_conversation', 'mark_conversation_read')
  loop
    execute format('revoke execute on function %s from public, anon, authenticated', f.sig);
  end loop;
end $$;

notify pgrst, 'reload schema';

-- ── UNDO (brings Coda back exactly as it was) ───────────────────────────────
-- do $$ declare t record; begin
--   for t in select tablename from pg_tables where schemaname = 'coda_archive' loop
--     execute format('alter table coda_archive.%I set schema public', t.tablename);
--   end loop;
--   for t in select viewname as tablename from pg_views where schemaname = 'coda_archive' loop
--     execute format('alter view coda_archive.%I set schema public', t.tablename);
--   end loop;
-- end $$;
-- grant select, insert, update, delete on all tables in schema public to anon, authenticated;
-- drop policy "Users read own profile" on public.profiles;
-- create policy "public profiles readable" on public.profiles for select using (true);
-- create policy "anyone reads studios" on public.studios for select using (true);
-- create policy "video visibility" on public.videos for select using (
--   can_view_item(auth.uid(), 'video'::text, id) or exists (
--     select 1 from profiles p where p.user_id = auth.uid() and p.id in (
--       select owner_profile_id from visibility_settings
--       where item_type = 'video' and item_id = videos.id)));
-- grant execute on function public.can_view_item(uuid, text, uuid) to anon, authenticated;
-- (plus is_blocked, is_blocked_between, open_conversation, mark_conversation_read)
