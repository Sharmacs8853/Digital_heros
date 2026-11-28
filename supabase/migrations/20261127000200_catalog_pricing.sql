-- =============================================================================
-- 0002 · Catalogue & pricing (ENGINEERING_PLAN §3.3)
-- Parameter-driven products: a variant = product + configuration. No SKU table.
-- Money: integer minor units for fixed amounts; numeric for per-unit rates.
-- =============================================================================

create type public.pricing_model as enum ('area', 'fixed', 'per_item');

create table public.divisions (
  id          uuid primary key default gen_random_uuid(),
  slug        text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name        text not null,
  tagline     text,
  sort_order  int  not null default 0,
  is_active   boolean not null default true,
  created_at  timestamptz not null default now()
);

create table public.tax_rates (
  id          uuid primary key default gen_random_uuid(),
  code        text not null unique,
  label       text not null,                         -- shown to customers, e.g. 'GST' / 'VAT'
  rate_bps    int  not null check (rate_bps between 0 and 10000),
  valid_from  date not null default current_date,
  valid_to    date,
  check (valid_to is null or valid_to > valid_from)
);

create table public.products (
  id               uuid primary key default gen_random_uuid(),
  division_id      uuid not null references public.divisions (id),
  slug             text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name             text not null,
  summary          text,
  pricing_model    public.pricing_model not null,
  -- per cm² for 'area', per unit for 'fixed' / 'per_item'; major units (₹)
  base_rate        numeric(12, 6) not null check (base_rate >= 0),
  min_unit_minor   int  not null default 0 check (min_unit_minor >= 0),
  setup_fee_minor  int  not null default 0 check (setup_fee_minor >= 0),
  currency         char(3) not null default 'INR',
  -- {minWidthMm,maxWidthMm,minHeightMm,maxHeightMm,stepMm} — empty for fixed-size products
  size_rules       jsonb not null default '{}'::jsonb,
  qty_rules        jsonb not null default '{"min":1,"max":100000,"step":1}'::jsonb,
  -- {bleedMm, dpi, outputs:["pdf","png"]} — consumed by the print-file engine
  print_spec       jsonb not null default '{"bleedMm":2,"dpi":300,"outputs":["pdf","png"]}'::jsonb,
  tax_rate_id      uuid not null references public.tax_rates (id),
  pricing_version  int  not null default 1,
  is_active        boolean not null default true,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

create index products_division_active_idx on public.products (division_id) where is_active;

create table public.option_groups (
  id          uuid primary key default gen_random_uuid(),
  product_id  uuid not null references public.products (id) on delete cascade,
  code        text not null,
  label       text not null,
  input_type  text not null check (input_type in ('select', 'radio', 'swatch', 'toggle')),
  is_required boolean not null default true,
  sort_order  int not null default 0,
  unique (product_id, code)
);

create table public.option_values (
  id                uuid primary key default gen_random_uuid(),
  group_id          uuid not null references public.option_groups (id) on delete cascade,
  code              text not null,
  label             text not null,
  price_adder       numeric(12, 6) not null default 0 check (price_adder >= 0),  -- per unit, major units
  price_multiplier  numeric(6, 4)  not null default 1.0 check (price_multiplier > 0),
  is_default        boolean not null default false,
  is_active         boolean not null default true,
  sort_order        int not null default 0,
  unique (group_id, code)
);

-- At most one default value per option group.
create unique index option_values_one_default_idx
  on public.option_values (group_id) where is_default;

create table public.volume_tiers (
  id            uuid primary key default gen_random_uuid(),
  product_id    uuid not null references public.products (id) on delete cascade,
  min_qty       int not null check (min_qty > 1),
  discount_bps  int not null check (discount_bps between 0 and 9000),
  unique (product_id, min_qty)
);

-- Persisted quotes (cart lines / saved quotes). Live typing never writes here.
create table public.price_quotes (
  id                 uuid primary key default gen_random_uuid(),
  user_id            uuid references auth.users (id) on delete cascade,
  guest_id           uuid,
  product_id         uuid not null references public.products (id),
  pricing_version    int  not null,
  config             jsonb not null,
  config_hash        text not null,
  breakdown          jsonb not null,
  total_gross_minor  int  not null check (total_gross_minor >= 0),
  currency           char(3) not null,
  expires_at         timestamptz not null default now() + interval '7 days',
  created_at         timestamptz not null default now(),
  check (user_id is not null or guest_id is not null)
);

create index price_quotes_user_idx  on public.price_quotes (user_id, created_at desc);
create index price_quotes_guest_idx on public.price_quotes (guest_id, created_at desc) where guest_id is not null;

-- -----------------------------------------------------------------------------
-- pricing_version: bumped by the DATABASE whenever anything price-affecting
-- changes, so stale quotes are always detected at checkout (ADR: no surprises).
-- -----------------------------------------------------------------------------
create or replace function public.products_bump_pricing_version()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if (new.base_rate, new.min_unit_minor, new.setup_fee_minor, new.currency,
      new.size_rules, new.qty_rules, new.tax_rate_id, new.pricing_model)
     is distinct from
     (old.base_rate, old.min_unit_minor, old.setup_fee_minor, old.currency,
      old.size_rules, old.qty_rules, old.tax_rate_id, old.pricing_model)
  then
    new.pricing_version := old.pricing_version + 1;
  end if;
  return new;
end;
$$;

create trigger products_pricing_version
  before update on public.products
  for each row execute function public.products_bump_pricing_version();

create trigger products_set_updated_at
  before update on public.products
  for each row execute function public.set_updated_at();

create or replace function public.bump_product_pricing_version(p_product_id uuid)
returns void
language sql
set search_path = ''
as $$
  update public.products
  set pricing_version = pricing_version + 1
  where id = p_product_id;
$$;

create or replace function public.volume_tiers_changed()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  perform public.bump_product_pricing_version(coalesce(new.product_id, old.product_id));
  return null;
end;
$$;

create trigger volume_tiers_bump_version
  after insert or update or delete on public.volume_tiers
  for each row execute function public.volume_tiers_changed();

create or replace function public.option_values_changed()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  perform public.bump_product_pricing_version(
    (select product_id from public.option_groups where id = coalesce(new.group_id, old.group_id))
  );
  return null;
end;
$$;

create trigger option_values_bump_version
  after insert or update or delete on public.option_values
  for each row execute function public.option_values_changed();

-- -----------------------------------------------------------------------------
-- Row Level Security: catalogue is public-read, admin-write.
-- price_quotes are written only by the server (service role); users read their own.
-- -----------------------------------------------------------------------------
alter table public.divisions     enable row level security;
alter table public.tax_rates     enable row level security;
alter table public.products      enable row level security;
alter table public.option_groups enable row level security;
alter table public.option_values enable row level security;
alter table public.volume_tiers  enable row level security;
alter table public.price_quotes  enable row level security;

create policy "divisions: public read"  on public.divisions for select using (is_active or (select public.is_admin()));
create policy "tax_rates: public read"  on public.tax_rates for select using (true);
create policy "products: public read"   on public.products  for select using (is_active or (select public.is_admin()));
create policy "option_groups: public read" on public.option_groups for select using (true);
create policy "option_values: public read" on public.option_values for select using (is_active or (select public.is_admin()));
create policy "volume_tiers: public read"  on public.volume_tiers  for select using (true);

create policy "divisions: admin write"     on public.divisions     for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "tax_rates: admin write"     on public.tax_rates     for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "products: admin write"      on public.products      for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "option_groups: admin write" on public.option_groups for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "option_values: admin write" on public.option_values for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "volume_tiers: admin write"  on public.volume_tiers  for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

create policy "price_quotes: read own" on public.price_quotes for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_admin()));
