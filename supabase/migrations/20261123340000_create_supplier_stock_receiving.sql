-- Supplier register and append-only goods-received workflow.
-- Receipts are finalized atomically: header, lines, physical stock and ledger
-- movements commit together or not at all.

create sequence public.stock_receipt_number_seq;

create table public.suppliers (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(btrim(name)) between 2 and 160),
  contact_name text,
  email text,
  phone text,
  tax_reference text,
  address text,
  notes text,
  is_active boolean not null default true,
  created_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index suppliers_name_ci_uidx on public.suppliers (lower(name));
create index suppliers_active_name_idx on public.suppliers (is_active, name);

create trigger set_suppliers_updated_at
before update on public.suppliers
for each row execute function public.set_updated_at();

create table public.stock_receipts (
  id uuid primary key default gen_random_uuid(),
  receipt_number text not null unique,
  supplier_id uuid not null references public.suppliers(id) on delete restrict,
  supplier_name_snapshot text not null,
  supplier_invoice_reference text,
  currency_code char(3) not null default 'MWK'
    check (currency_code ~ '^[A-Z]{3}$'),
  total_cost numeric(14,2) not null default 0 check (total_cost >= 0),
  received_at timestamptz not null default now(),
  received_by uuid not null references auth.users(id) on delete restrict,
  notes text,
  created_at timestamptz not null default now()
);

create index stock_receipts_supplier_date_idx
  on public.stock_receipts (supplier_id, received_at desc);
create index stock_receipts_date_idx
  on public.stock_receipts (received_at desc);

create table public.stock_receipt_items (
  id uuid primary key default gen_random_uuid(),
  receipt_id uuid not null references public.stock_receipts(id) on delete restrict,
  inventory_id uuid not null references public.inventory(id) on delete restrict,
  product_name_snapshot text not null,
  sku_snapshot text not null,
  variant_name_snapshot text,
  quantity_received integer not null check (quantity_received > 0),
  unit_cost numeric(14,2) not null check (unit_cost >= 0),
  line_total numeric(14,2) generated always as
    (quantity_received::numeric * unit_cost) stored,
  created_at timestamptz not null default now(),
  unique (receipt_id, inventory_id)
);

create index stock_receipt_items_inventory_idx
  on public.stock_receipt_items (inventory_id, created_at desc);

alter table public.suppliers enable row level security;
alter table public.stock_receipts enable row level security;
alter table public.stock_receipt_items enable row level security;

create policy "suppliers.read can read suppliers"
on public.suppliers for select to authenticated
using (public.has_permission(auth.uid(), 'suppliers.read'));

create policy "suppliers.write can manage suppliers"
on public.suppliers for all to authenticated
using (public.has_permission(auth.uid(), 'suppliers.write'))
with check (public.has_permission(auth.uid(), 'suppliers.write'));

create policy "inventory.read can read stock receipts"
on public.stock_receipts for select to authenticated
using (public.has_permission(auth.uid(), 'inventory.read'));

create policy "inventory.read can read stock receipt items"
on public.stock_receipt_items for select to authenticated
using (public.has_permission(auth.uid(), 'inventory.read'));

-- Receipts and their lines are immutable. Corrections require a separately
-- documented stock movement; deleting a receipt must never erase its trail.
create or replace function public.reject_stock_receipt_mutation()
returns trigger
language plpgsql
set search_path = ''
as $function$
begin
  raise exception 'Stock receipts are append-only; record a separate correction'
    using errcode = '55000';
end;
$function$;

create trigger stock_receipts_append_only
before update or delete on public.stock_receipts
for each row execute function public.reject_stock_receipt_mutation();

create trigger stock_receipt_items_append_only
before update or delete on public.stock_receipt_items
for each row execute function public.reject_stock_receipt_mutation();

revoke all on function public.reject_stock_receipt_mutation() from public, anon, authenticated;

-- inventory.write is the receiving permission. The RPC creates a complete
-- goods-received note and updates inventory + movement history atomically.
create or replace function public.receive_supplier_stock(
  p_supplier_id uuid,
  p_lines jsonb,
  p_supplier_invoice_reference text default null,
  p_currency_code text default 'MWK',
  p_notes text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_user_id uuid := auth.uid();
  v_supplier public.suppliers%rowtype;
  v_receipt_id uuid;
  v_receipt_number text;
  v_line record;
  v_inventory_id uuid;
  v_product_name text;
  v_sku text;
  v_variant_name text;
  v_total numeric := 0;
  v_line_count integer;
  v_distinct_count integer;
begin
  if v_user_id is null then
    raise exception 'Authentication required' using errcode = '28000';
  end if;

  if not public.has_permission(v_user_id, 'inventory.write') then
    raise exception 'Missing permission: inventory.write' using errcode = '42501';
  end if;

  if p_supplier_id is null then
    raise exception 'A supplier is required' using errcode = '22004';
  end if;

  select * into v_supplier
  from public.suppliers
  where id = p_supplier_id and is_active = true
  for share;

  if not found then
    raise exception 'Active supplier not found' using errcode = 'P0002';
  end if;

  if p_lines is null or jsonb_typeof(p_lines) <> 'array'
     or jsonb_array_length(p_lines) < 1
     or jsonb_array_length(p_lines) > 100 then
    raise exception 'Provide between 1 and 100 receipt lines' using errcode = '22023';
  end if;

  if p_currency_code is null or p_currency_code !~ '^[A-Z]{3}$' then
    raise exception 'Currency code must be a three-letter uppercase code' using errcode = '22023';
  end if;

  if p_supplier_invoice_reference is not null
     and length(btrim(p_supplier_invoice_reference)) > 120 then
    raise exception 'Supplier invoice reference is too long' using errcode = '22023';
  end if;

  if p_notes is not null and length(btrim(p_notes)) > 1000 then
    raise exception 'Receipt notes are too long' using errcode = '22023';
  end if;

  select count(*), count(distinct x.inventory_id)
  into v_line_count, v_distinct_count
  from jsonb_to_recordset(p_lines) as x(
    inventory_id uuid,
    quantity integer,
    unit_cost numeric
  );

  if v_line_count < 1 or v_line_count <> jsonb_array_length(p_lines) then
    raise exception 'Every receipt line must contain a valid inventory item' using errcode = '22023';
  end if;

  if exists (
    select 1
    from jsonb_to_recordset(p_lines) as x(
      inventory_id uuid,
      quantity integer,
      unit_cost numeric
    )
    where x.inventory_id is null
       or x.quantity is null or x.quantity <= 0
       or x.unit_cost is null or x.unit_cost < 0
  ) then
    raise exception 'Receipt quantities must be positive and unit costs cannot be negative' using errcode = '22023';
  end if;

  if v_line_count <> v_distinct_count then
    raise exception 'Each inventory item must appear once per receipt' using errcode = '22023';
  end if;

  select coalesce(sum(x.quantity::numeric * round(x.unit_cost, 2)), 0)
  into v_total
  from jsonb_to_recordset(p_lines) as x(
    inventory_id uuid,
    quantity integer,
    unit_cost numeric
  );

  if v_total > 999999999999.99 then
    raise exception 'Receipt total exceeds the supported amount' using errcode = '22003';
  end if;

  -- Lock inventory rows in deterministic order to serialize concurrent
  -- receipts and avoid deadlocks when a delivery contains multiple products.
  for v_line in
    select x.inventory_id
    from jsonb_to_recordset(p_lines) as x(inventory_id uuid)
    order by x.inventory_id
  loop
    select i.id into v_inventory_id
    from public.inventory i
    where i.id = v_line.inventory_id
    for update;

    if not found then
      raise exception 'Inventory item % not found', v_line.inventory_id
        using errcode = 'P0002';
    end if;
  end loop;

  v_receipt_number := 'GRN-' || to_char(clock_timestamp(), 'YYYYMMDD') || '-' ||
    lpad(nextval('public.stock_receipt_number_seq')::text, 6, '0');

  insert into public.stock_receipts (
    receipt_number, supplier_id, supplier_name_snapshot,
    supplier_invoice_reference, currency_code, total_cost, received_by, notes
  ) values (
    v_receipt_number, p_supplier_id, v_supplier.name,
    nullif(btrim(p_supplier_invoice_reference), ''),
    p_currency_code, v_total, v_user_id, nullif(btrim(p_notes), '')
  )
  returning id into v_receipt_id;

  for v_line in
    select x.inventory_id, x.quantity, x.unit_cost
    from jsonb_to_recordset(p_lines) as x(
      inventory_id uuid,
      quantity integer,
      unit_cost numeric
    )
    order by x.inventory_id
  loop
    select p.name, coalesce(v.sku, p.sku), v.name
    into v_product_name, v_sku, v_variant_name
    from public.inventory i
    join public.products p on p.id = i.product_id
    left join public.product_variants v on v.id = i.variant_id
    where i.id = v_line.inventory_id;

    insert into public.stock_receipt_items (
      receipt_id, inventory_id, product_name_snapshot,
      sku_snapshot, variant_name_snapshot, quantity_received, unit_cost
    ) values (
      v_receipt_id, v_line.inventory_id, v_product_name,
      v_sku, v_variant_name, v_line.quantity, v_line.unit_cost
    );

    update public.inventory
    set quantity_on_hand = quantity_on_hand + v_line.quantity
    where id = v_line.inventory_id;

    insert into public.inventory_movements (
      inventory_id, movement_type, quantity_delta,
      reference_type, reference_id, note, created_by
    ) values (
      v_line.inventory_id, 'supplier_receipt',
      v_line.quantity, 'stock_receipt', v_receipt_id,
      'Goods received on ' || v_receipt_number, v_user_id
    );

  end loop;

  perform public.log_audit_event(
    'inventory.stock_received',
    'stock_receipt',
    v_receipt_id,
    jsonb_build_object(
      'receipt_number', v_receipt_number,
      'supplier_id', p_supplier_id,
      'line_count', v_line_count,
      'total_cost', v_total,
      'currency_code', p_currency_code
    )
  );

  return v_receipt_id;
end;
$function$;

revoke all on function public.receive_supplier_stock(uuid, jsonb, text, text, text)
from public, anon;

grant execute on function public.receive_supplier_stock(uuid, jsonb, text, text, text)
to authenticated;

insert into public.permissions (key, description)
values
  ('suppliers.read', 'View supplier records and details.'),
  ('suppliers.write', 'Create and update supplier records.')
on conflict (key) do nothing;

insert into public.role_permissions (role_id, permission_id)
select r.id, p.id
from public.roles r
cross join public.permissions p
where r.name = 'admin'
  and p.key in ('suppliers.read', 'suppliers.write')
on conflict do nothing;

insert into public.role_permissions (role_id, permission_id)
select r.id, p.id
from public.roles r
cross join public.permissions p
where r.name = 'staff'
  and p.key = 'suppliers.read'
on conflict do nothing;

comment on table public.stock_receipts is
  'Immutable goods-received notes. Each receipt is created atomically with stock receipt movements.';
comment on table public.stock_receipt_items is
  'Immutable line-level quantities and supplier unit costs for each goods-received note.';
