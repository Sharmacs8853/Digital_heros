-- =============================================================================
-- 0009 · Print files behind the approval gate (PRD §7, §8, §11; ADR-004, ADR-022)
--
-- A print job renders an order line's APPROVED proof at full product DPI, one
-- output per row (1 row for normal designs, N rows for CSV variable data).
-- Jobs run in chunks (serverless time limits): each call takes a short lease,
-- renders a few rows, records progress and releases the lease.
-- Customers never see production files (PRD §10): admins only.
-- =============================================================================

create type public.print_job_status as enum ('queued', 'running', 'done', 'failed');

create table public.print_jobs (
  id              uuid primary key default gen_random_uuid(),
  order_id        uuid not null references public.orders (id) on delete cascade,
  order_item_id   uuid not null references public.order_items (id) on delete cascade,
  proof_id        uuid not null references public.proofs (id),
  status          public.print_job_status not null default 'queued',
  total_rows      int  not null check (total_rows > 0),
  done_rows       int  not null default 0 check (done_rows >= 0),
  locked_until    timestamptz,
  error           text,
  created_by      uuid references auth.users (id),
  created_at      timestamptz not null default now(),
  finished_at     timestamptz,
  check (done_rows <= total_rows)
);

create index print_jobs_item_idx on public.print_jobs (order_item_id, created_at desc);
-- At most one unfinished job per order line.
create unique index print_jobs_one_active_idx on public.print_jobs (order_item_id)
  where status in ('queued', 'running');

create table public.print_files (
  id             uuid primary key default gen_random_uuid(),
  job_id         uuid not null references public.print_jobs (id) on delete cascade,
  order_id       uuid not null references public.orders (id) on delete cascade,
  order_item_id  uuid not null references public.order_items (id) on delete cascade,
  -- null = the whole line (single design, or all CSV rows combined into one PDF)
  row_no         int check (row_no is null or row_no > 0),
  kind           text not null check (kind in ('pdf', 'png')),
  file_name      text not null,
  storage_path   text not null unique,
  bytes          int  not null check (bytes > 0),
  dpi            int  not null check (dpi > 0),
  created_at     timestamptz not null default now()
);

create index print_files_item_idx on public.print_files (order_item_id, row_no, kind);

alter table public.print_jobs  enable row level security;
alter table public.print_files enable row level security;

create policy "print_jobs: admins read" on public.print_jobs
  for select to authenticated using ((select public.is_admin()));
create policy "print_files: admins read" on public.print_files
  for select to authenticated using ((select public.is_admin()));

grant select on public.print_jobs, public.print_files to authenticated;
grant all on public.print_jobs, public.print_files to service_role;

-- Private bucket; files are grouped per order: <order number>/<file name>
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('print-files', 'print-files', false, 104857600, array['application/pdf', 'image/png'])
on conflict (id) do nothing;

-- -----------------------------------------------------------------------------
-- claim_print_job: take a short lease so two callers never render the same job.
-- Returns the job row if this caller got the lease, nothing otherwise.
-- -----------------------------------------------------------------------------
create or replace function public.claim_print_job(p_job_id uuid, p_lease_seconds int)
returns setof public.print_jobs
language sql
security definer
set search_path = ''
as $$
  update public.print_jobs
  set status = 'running',
      locked_until = now() + make_interval(secs => p_lease_seconds)
  where id = p_job_id
    and status in ('queued', 'running')
    and (locked_until is null or locked_until < now())
  returning *;
$$;

revoke execute on function public.claim_print_job(uuid, int) from public, anon, authenticated;
grant execute on function public.claim_print_job(uuid, int) to service_role;
