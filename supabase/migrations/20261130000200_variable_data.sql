-- =============================================================================
-- 0010 · CSV variable data per order line (PRD §7 CSV merge; ADR-023)
--
-- One active data set per order line (a new upload replaces it). Rows are stored
-- as parsed JSON after server-side validation (columns, empty values, every row
-- fits its text box with the real fonts). Customers upload through the API; the
-- server writes with the service role. Locked once a proof is approved.
-- =============================================================================

create table public.variable_data_sets (
  id             uuid primary key default gen_random_uuid(),
  order_id       uuid not null references public.orders (id) on delete cascade,
  order_item_id  uuid not null unique references public.order_items (id) on delete cascade,
  file_name      text not null check (char_length(file_name) between 1 and 200),
  columns        text[] not null,
  rows           jsonb not null,
  row_count      int  not null check (row_count between 1 and 1000),
  uploaded_by    uuid references auth.users (id),
  uploaded_at    timestamptz not null default now()
);

alter table public.variable_data_sets enable row level security;

create policy "variable_data_sets: read via own order" on public.variable_data_sets
  for select to authenticated
  using (exists (
    select 1 from public.orders o
    where o.id = order_id and (o.user_id = (select auth.uid()) or (select public.is_admin()))
  ));

grant select on public.variable_data_sets to authenticated;
grant all on public.variable_data_sets to service_role;
