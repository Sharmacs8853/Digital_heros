-- =============================================================================
-- 0007 · Orders and payments (PRD §5, §11; ADR-002, ADR-019)
--
-- Pipeline (PRD §11) = order_status:
--   quote → order → artwork → proof → production → completed   (+ cancelled)
-- "quote" = checkout started, not paid yet. Only Stripe can move an order to
-- "order", through mark_order_paid(), which checks the amount Stripe charged.
-- Orders and their lines are SNAPSHOTS: prices, configuration and the design
-- document are copied, so later catalogue or design edits never change them.
-- =============================================================================

create type public.order_status as enum (
  'quote', 'order', 'artwork', 'proof', 'production', 'completed', 'cancelled'
);

create table public.orders (
  id                          uuid primary key default gen_random_uuid(),
  order_number                bigint generated always as identity (start with 1001) unique,
  user_id                     uuid not null references auth.users (id),
  status                      public.order_status not null default 'quote',
  currency                    char(3) not null,
  subtotal_net_minor          int not null check (subtotal_net_minor >= 0),
  discount_minor              int not null check (discount_minor >= 0),
  setup_fees_minor            int not null check (setup_fees_minor >= 0),
  net_minor                   int not null check (net_minor >= 0),
  tax_minor                   int not null check (tax_minor >= 0),
  total_minor                 int not null check (total_minor > 0),
  customer_email              text not null,
  stripe_checkout_session_id  text unique,
  stripe_payment_intent_id    text,
  paid_at                     timestamptz,
  created_at                  timestamptz not null default now(),
  updated_at                  timestamptz not null default now()
);

create index orders_user_recent_idx on public.orders (user_id, created_at desc);
create index orders_status_idx on public.orders (status, created_at desc);

create trigger orders_set_updated_at
  before update on public.orders
  for each row execute function public.set_updated_at();

create table public.order_items (
  id                uuid primary key default gen_random_uuid(),
  order_id          uuid not null references public.orders (id) on delete cascade,
  line_no           int  not null check (line_no > 0),
  -- Link to the live rows for convenience (reorder); the snapshot below is what counts.
  design_id         uuid references public.designs (id) on delete set null,
  product_id        uuid not null references public.products (id),
  product_slug      text not null,
  product_name      text not null,
  design_name       text not null,
  quantity          int  not null check (quantity > 0),
  config            jsonb not null,
  design_document   jsonb not null,
  breakdown         jsonb not null,
  pricing_version   int  not null,
  total_minor       int  not null check (total_minor > 0),
  unique (order_id, line_no)
);

create index order_items_order_idx on public.order_items (order_id);

-- Every status change, for the admin pipeline and the audit trail.
create table public.order_status_history (
  id           bigint generated always as identity primary key,
  order_id     uuid not null references public.orders (id) on delete cascade,
  from_status  public.order_status,
  to_status    public.order_status not null,
  changed_by   uuid references auth.users (id),
  note         text,
  created_at   timestamptz not null default now()
);

create index order_status_history_order_idx on public.order_status_history (order_id, created_at);

-- Stripe webhook events already handled (idempotency: Stripe retries deliveries).
create table public.stripe_events (
  id           text primary key,
  type         text not null,
  received_at  timestamptz not null default now()
);

-- -----------------------------------------------------------------------------
-- RLS: customers READ their own orders; all writes go through the server.
-- -----------------------------------------------------------------------------
alter table public.orders               enable row level security;
alter table public.order_items          enable row level security;
alter table public.order_status_history enable row level security;
alter table public.stripe_events        enable row level security;

create policy "orders: read own (admins read all)" on public.orders
  for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin()));

create policy "order_items: read via own order" on public.order_items
  for select to authenticated
  using (exists (
    select 1 from public.orders o
    where o.id = order_id and (o.user_id = (select auth.uid()) or (select public.is_admin()))
  ));

create policy "order_status_history: read via own order" on public.order_status_history
  for select to authenticated
  using (exists (
    select 1 from public.orders o
    where o.id = order_id and (o.user_id = (select auth.uid()) or (select public.is_admin()))
  ));

grant select on public.orders, public.order_items, public.order_status_history to authenticated;
grant all on public.orders, public.order_items, public.order_status_history, public.stripe_events
  to service_role;

-- -----------------------------------------------------------------------------
-- mark_order_paid: the ONLY way an order becomes paid. One transaction:
-- check the charged amount, flip quote → order, log history, empty the cart lines
-- that were ordered. Safe to call twice (webhook + success page, retries):
-- the second call finds no 'quote' row and changes nothing.
-- Returns: 'paid' | 'already_paid' | 'amount_mismatch' | 'not_found'
-- -----------------------------------------------------------------------------
create or replace function public.mark_order_paid(
  p_order_id uuid,
  p_session_id text,
  p_payment_intent_id text,
  p_amount_minor int,
  p_currency text
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order public.orders%rowtype;
begin
  select * into v_order
  from public.orders
  where id = p_order_id and stripe_checkout_session_id = p_session_id
  for update;

  if not found then
    return 'not_found';
  end if;

  if v_order.status <> 'quote' then
    return 'already_paid';
  end if;

  if v_order.total_minor <> p_amount_minor or lower(v_order.currency) <> lower(p_currency) then
    return 'amount_mismatch';
  end if;

  update public.orders
  set status = 'order', paid_at = now(), stripe_payment_intent_id = p_payment_intent_id
  where id = p_order_id;

  insert into public.order_status_history (order_id, from_status, to_status, note)
  values (p_order_id, 'quote', 'order', 'Payment confirmed by Stripe');

  delete from public.cart_items c
  using public.order_items i
  where i.order_id = p_order_id
    and c.user_id = v_order.user_id
    and c.design_id = i.design_id;

  return 'paid';
end;
$$;

-- Server only: never callable from the browser.
revoke execute on function public.mark_order_paid(uuid, text, text, int, text) from public, anon, authenticated;
grant execute on function public.mark_order_paid(uuid, text, text, int, text) to service_role;
