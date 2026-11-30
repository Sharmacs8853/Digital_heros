-- =============================================================================
-- 0006 · Cart (PRD §5, ADR-002 / ADR-018)
--
-- A cart line = one saved design + a quantity. Prices are NOT stored here: the
-- server prices every line live from the design's configuration, so the cart can
-- never show a stale price. The price is snapshotted onto the order at checkout.
-- =============================================================================

create table public.cart_items (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users (id) on delete cascade,
  design_id   uuid not null references public.designs (id) on delete cascade,
  quantity    int  not null check (quantity between 1 and 1000000),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  -- Adding the same design again updates its quantity instead of duplicating it.
  unique (user_id, design_id)
);

create index cart_items_user_idx on public.cart_items (user_id, created_at);

create trigger cart_items_set_updated_at
  before update on public.cart_items
  for each row execute function public.set_updated_at();

alter table public.cart_items enable row level security;

create policy "cart_items: read own" on public.cart_items
  for select to authenticated
  using (user_id = (select auth.uid()));

-- You can only put YOUR OWN designs in YOUR OWN cart.
create policy "cart_items: insert own" on public.cart_items
  for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and exists (
      select 1 from public.designs d
      where d.id = design_id and d.user_id = (select auth.uid())
    )
  );

create policy "cart_items: update own" on public.cart_items
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy "cart_items: delete own" on public.cart_items
  for delete to authenticated
  using (user_id = (select auth.uid()));

grant select, insert, update, delete on public.cart_items to authenticated;
grant all on public.cart_items to service_role;
