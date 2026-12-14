-- Signup attribution (Dec 13 2026). Add-only: one new table, nothing else changes.
--
-- One row per account that signed up after arriving on a utm-tagged link
-- (for example routinex.org/?utm_source=instagram&utm_medium=bio). Accounts
-- with no tag have no row. Written once at signup by /api/attribution from the
-- first-touch `rx_utm` cookie; never updated afterwards.
--
-- Service role only: RLS is on and there are no policies, so the browser can
-- never read or write it. Rows disappear with the account (on delete cascade).

create table if not exists public.signup_attribution (
  user_id        uuid primary key references auth.users(id) on delete cascade,
  utm_source     text,
  utm_medium     text,
  utm_campaign   text,
  utm_content    text,
  utm_term       text,
  landing_path   text,
  referrer_host  text,
  first_touch_at timestamptz,
  created_at     timestamptz not null default now()
);

alter table public.signup_attribution enable row level security;

comment on table public.signup_attribution is
  'First-touch campaign tags captured at signup. Service role only. Campaign tags only, no dancer data.';

-- Read it: signups, accounts that ran a report, and payers, by source.
--
-- select coalesce(a.utm_source, '(no tag)')  as source,
--        coalesce(a.utm_medium, '')           as medium,
--        coalesce(a.utm_campaign, '')         as campaign,
--        count(*)                             as signups,
--        count(*) filter (where exists (select 1 from public.analyses x where x.user_id = u.id)) as ran_report,
--        count(*) filter (where exists (select 1 from public.payments p where p.user_id = u.id)) as paid
--   from auth.users u
--   left join public.signup_attribution a on a.user_id = u.id
--  where u.created_at >= '2026-12-14T02:00:00Z'   -- tracking went live
--  group by 1, 2, 3
--  order by signups desc;
