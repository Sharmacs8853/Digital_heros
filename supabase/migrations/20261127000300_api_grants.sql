-- =============================================================================
-- 0003 · Explicit table privileges for the Data API roles
--
-- New Supabase projects no longer auto-grant privileges on new public tables.
-- Two layers must BOTH allow an action:
--   1. GRANT  → may this role touch the table at all?   (this file)
--   2. RLS    → which rows may it see or change?         (policies in 0001/0002)
-- Grants here are deliberately minimal; RLS still restricts every row.
-- Rule for future migrations: every new table ships with its own GRANTs.
-- =============================================================================

-- Server-side code (service role) bypasses RLS but still needs table privileges.
grant usage on schema public to anon, authenticated, service_role;
grant all on all tables in schema public to service_role;

-- -----------------------------------------------------------------------------
-- Catalogue: anyone may read (RLS hides inactive rows);
-- writes are granted to signed-in users but RLS allows only admins.
-- -----------------------------------------------------------------------------
grant select on
  public.divisions,
  public.tax_rates,
  public.products,
  public.option_groups,
  public.option_values,
  public.volume_tiers
to anon, authenticated;

grant insert, update, delete on
  public.divisions,
  public.tax_rates,
  public.products,
  public.option_groups,
  public.option_values,
  public.volume_tiers
to authenticated;

-- -----------------------------------------------------------------------------
-- Profiles: signed-in users read (own row via RLS) and update only safe columns.
-- Rows are created by the on_auth_user_created trigger, never by clients.
-- (Column-level UPDATE grant is already in 0001.)
-- -----------------------------------------------------------------------------
grant select on public.profiles to authenticated;

-- -----------------------------------------------------------------------------
-- Price quotes: written by the server only; users read their own via RLS.
-- -----------------------------------------------------------------------------
grant select on public.price_quotes to authenticated;
