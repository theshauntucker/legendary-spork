-- Free sample report -> paid unlock (Dec 13 2026). Additive only.
-- MUST be applied to production (xkckvrbxaessudolxhte) BEFORE this branch deploys:
-- the dashboard and report pages select these columns. Migration name: sample_report_unlock_2026_12_13.
-- Existing rows keep the defaults, so every report already delivered stays a full report.
alter table public.analyses add column if not exists is_sample boolean not null default false;
alter table public.analyses add column if not exists unlocked_at timestamptz;
alter table public.user_credits add column if not exists sample_pending boolean not null default false;
