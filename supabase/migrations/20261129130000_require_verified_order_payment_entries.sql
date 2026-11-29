alter table public.order_payment_transactions
  add column if not exists provider_checked boolean not null default false;

-- Existing ledger rows were inserted by staff through the verified transaction workflow.
update public.order_payment_transactions
set provider_checked = true
where provider_checked = false;

drop policy if exists "orders.write can record verified payment transactions"
  on public.order_payment_transactions;

create policy "orders.write can record verified payment transactions"
on public.order_payment_transactions
for insert to authenticated
with check (
  provider_checked = true
  and public.has_permission(auth.uid(), 'orders.write')
);

create or replace function public.require_verified_order_payment_transaction()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.provider_checked is not true then
    raise exception 'Confirm the provider account was checked before recording a payment transaction.';
  end if;
  return new;
end;
$$;

drop trigger if exists require_verified_order_payment_transaction_trigger
  on public.order_payment_transactions;

create trigger require_verified_order_payment_transaction_trigger
before insert on public.order_payment_transactions
for each row execute function public.require_verified_order_payment_transaction();

revoke all on function public.require_verified_order_payment_transaction() from public, anon, authenticated;
