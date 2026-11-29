create table if not exists public.business_document_delivery_attempts (
  id uuid primary key default gen_random_uuid(),
  document_id uuid not null references public.business_documents(id) on delete restrict,
  channel text not null default 'email' check (channel in ('email')),
  recipient text not null,
  status text not null default 'sending' check (status in ('sending','sent','failed')),
  attempt_number integer not null check (attempt_number > 0),
  provider_message_id text,
  error_code text,
  initiated_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  sent_at timestamptz
);

create index if not exists business_document_delivery_attempts_document_idx
  on public.business_document_delivery_attempts(document_id, created_at desc);

create unique index if not exists business_document_delivery_attempts_number_idx
  on public.business_document_delivery_attempts(document_id, attempt_number);

create unique index if not exists business_document_delivery_attempts_single_sending_idx
  on public.business_document_delivery_attempts(document_id)
  where status = 'sending';

alter table public.business_document_delivery_attempts enable row level security;

drop policy if exists "Staff can read business document delivery attempts"
  on public.business_document_delivery_attempts;

create policy "Staff can read business document delivery attempts"
on public.business_document_delivery_attempts
for select to authenticated
using (
  exists (
    select 1
    from public.business_documents d
    where d.id = document_id
      and (
        (d.source_type = 'order' and public.has_permission(auth.uid(), 'orders.read'))
        or (d.source_type = 'repair' and public.has_permission(auth.uid(), 'repairs.read'))
        or (d.source_type = 'rental' and public.has_permission(auth.uid(), 'rentals.read'))
        or (d.source_type = 'manual' and (
          public.has_permission(auth.uid(), 'orders.read')
          or public.has_permission(auth.uid(), 'repairs.read')
          or public.has_permission(auth.uid(), 'rentals.read')
        ))
      )
  )
);

grant select on public.business_document_delivery_attempts to authenticated;

revoke all on public.business_document_delivery_attempts from public, anon;
grant select, insert, update on public.business_document_delivery_attempts to service_role;
