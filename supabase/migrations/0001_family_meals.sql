-- ---------------------------------------------------------------------------
-- family_meals: the shared December meal plan for the family page (public/family-meals.html).
-- One row per secret link: the token IS the key to that plan. Row level security is on with NO policies, so the
-- browser (anon / signed-in) can never read or write this table directly; only the family-meals edge function can,
-- and only for the token it is given. Nothing about the household's money or accounts is ever kept here.
-- Safe to re-run.
-- ---------------------------------------------------------------------------
create table if not exists public.family_meals (
  token text primary key,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
alter table public.family_meals enable row level security;
revoke all on public.family_meals from anon, authenticated;
