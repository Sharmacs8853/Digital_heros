-- =============================================================================
-- 0005 · Saved designs + private storage for uploaded artwork (PRD §6, §9)
-- =============================================================================

-- -----------------------------------------------------------------------------
-- designs: one row per saved design, owned by a customer.
-- `config` = product configuration the design was made for (size + options),
-- `document` = the DesignDocument JSON (packages/core/src/design/schema.ts).
-- -----------------------------------------------------------------------------
create table public.designs (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null references auth.users (id) on delete cascade,
  product_id      uuid not null references public.products (id),
  name            text not null default 'Untitled design'
                  check (char_length(name) between 1 and 100),
  config          jsonb not null,
  document        jsonb not null,
  schema_version  int  not null default 1,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);

create index designs_user_recent_idx on public.designs (user_id, updated_at desc);

create trigger designs_set_updated_at
  before update on public.designs
  for each row execute function public.set_updated_at();

alter table public.designs enable row level security;

create policy "designs: read own (admins read all)" on public.designs
  for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin()));

create policy "designs: insert own" on public.designs
  for insert to authenticated
  with check (user_id = (select auth.uid()));

create policy "designs: update own" on public.designs
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy "designs: delete own" on public.designs
  for delete to authenticated
  using (user_id = (select auth.uid()));

-- Explicit privileges (new projects don't auto-grant; see 0003).
grant select, insert, update, delete on public.designs to authenticated;
grant all on public.designs to service_role;

-- -----------------------------------------------------------------------------
-- Storage: private bucket for customer artwork (logos now, print files later).
-- Path convention: <user_id>/<random>.<ext>
-- Uploads go through POST /api/v1/design-assets, which checks the real file type
-- and size and then writes with the service role, so there is NO insert policy for
-- users: they can't bypass the server's checks by uploading directly.
-- -----------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('design-assets', 'design-assets', false, 4194304, array['image/png', 'image/jpeg', 'image/webp'])
on conflict (id) do nothing;

create policy "design-assets: read own folder (admins read all)" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'design-assets'
    and ((storage.foldername(name))[1] = (select auth.uid())::text or (select public.is_admin()))
  );
