-- Applied to production Dec 13 2026 (approved by Shaun).
-- A locked free sample report must not be readable straight from the database by
-- its owner. Every app read of `analyses` goes through the service role, which is
-- unaffected by this policy.
alter policy "Users can view own analyses" on public.analyses
  using (auth.uid() = user_id and not (coalesce(is_sample, false) and unlocked_at is null));

-- Undo:
-- alter policy "Users can view own analyses" on public.analyses using (auth.uid() = user_id);
