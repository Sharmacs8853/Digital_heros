-- =============================================================================
-- 0008 · Proofs, versions and the approval log (PRD §8; ADR-021)
--
-- Per order line: v1, v2, … Each proof stores the EXACT design document it was
-- rendered from, so the approved proof is what gets printed (5C approval gate).
-- Only one proof per line can be pending, and only one can be approved.
-- Customers decide through decide_proof(), which checks ownership in the DB.
-- =============================================================================

create type public.proof_status as enum ('pending', 'approved', 'changes_requested', 'superseded');

create table public.proofs (
  id               uuid primary key default gen_random_uuid(),
  order_id         uuid not null references public.orders (id) on delete cascade,
  order_item_id    uuid not null references public.order_items (id) on delete cascade,
  version          int  not null check (version > 0),
  status           public.proof_status not null default 'pending',
  image_path       text not null,
  design_document  jsonb not null,
  created_by       uuid references auth.users (id),
  created_at       timestamptz not null default now(),
  decided_by       uuid references auth.users (id),
  decided_at       timestamptz,
  customer_comment text check (customer_comment is null or char_length(customer_comment) <= 2000),
  unique (order_item_id, version)
);

create index proofs_order_idx on public.proofs (order_id, order_item_id, version desc);
create unique index proofs_one_pending_idx  on public.proofs (order_item_id) where status = 'pending';
create unique index proofs_one_approved_idx on public.proofs (order_item_id) where status = 'approved';

-- Approval log: who did what to which version, and when (PRD §8 "approval logs").
create table public.proof_events (
  id          bigint generated always as identity primary key,
  proof_id    uuid not null references public.proofs (id) on delete cascade,
  order_id    uuid not null references public.orders (id) on delete cascade,
  action      text not null check (action in ('created', 'approved', 'changes_requested', 'superseded')),
  actor_id    uuid references auth.users (id),
  comment     text,
  created_at  timestamptz not null default now()
);

create index proof_events_order_idx on public.proof_events (order_id, created_at);

alter table public.proofs       enable row level security;
alter table public.proof_events enable row level security;

create policy "proofs: read via own order" on public.proofs
  for select to authenticated
  using (exists (
    select 1 from public.orders o
    where o.id = order_id and (o.user_id = (select auth.uid()) or (select public.is_admin()))
  ));

create policy "proof_events: read via own order" on public.proof_events
  for select to authenticated
  using (exists (
    select 1 from public.orders o
    where o.id = order_id and (o.user_id = (select auth.uid()) or (select public.is_admin()))
  ));

grant select on public.proofs, public.proof_events to authenticated;
grant all on public.proofs, public.proof_events to service_role;

-- Private bucket for proof images (signed URLs only).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('proofs', 'proofs', false, 20971520, array['image/png'])
on conflict (id) do nothing;

-- -----------------------------------------------------------------------------
-- decide_proof: the customer approves a pending proof or asks for changes.
-- Runs as the CALLER's identity check (auth.uid()) inside a definer function so it
-- can write; everything happens in one transaction. Returns the new status.
-- -----------------------------------------------------------------------------
create or replace function public.decide_proof(
  p_proof_id uuid,
  p_approve boolean,
  p_comment text
)
returns public.proof_status
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_proof public.proofs%rowtype;
  v_owner uuid;
  v_new   public.proof_status;
begin
  select p.* into v_proof from public.proofs p where p.id = p_proof_id for update;
  if not found then
    raise exception 'proof not found' using errcode = 'P0002';
  end if;

  select o.user_id into v_owner from public.orders o where o.id = v_proof.order_id;
  if v_owner is distinct from auth.uid() then
    raise exception 'not your proof' using errcode = '42501';
  end if;

  if v_proof.status <> 'pending' then
    raise exception 'proof is no longer pending' using errcode = 'P0001';
  end if;

  if not p_approve and coalesce(btrim(p_comment), '') = '' then
    raise exception 'say what should change' using errcode = '22023';
  end if;

  v_new := case when p_approve then 'approved' else 'changes_requested' end;

  update public.proofs
  set status = v_new,
      decided_by = auth.uid(),
      decided_at = now(),
      customer_comment = nullif(btrim(p_comment), '')
  where id = p_proof_id;

  insert into public.proof_events (proof_id, order_id, action, actor_id, comment)
  values (p_proof_id, v_proof.order_id, v_new::text, auth.uid(), nullif(btrim(p_comment), ''));

  return v_new;
end;
$$;

revoke execute on function public.decide_proof(uuid, boolean, text) from public, anon;
grant execute on function public.decide_proof(uuid, boolean, text) to authenticated;
