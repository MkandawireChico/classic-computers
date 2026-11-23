-- Supplier purchase orders with approval and partial receiving.
create sequence public.purchase_order_number_seq;

create table public.purchase_orders (
  id uuid primary key default gen_random_uuid(),
  order_number text not null unique,
  supplier_id uuid not null references public.suppliers(id) on delete restrict,
  supplier_name_snapshot text not null,
  status text not null default 'draft'
    check (status in ('draft','submitted','approved','partially_received','received','cancelled')),
  currency_code char(3) not null default 'MWK' check (currency_code ~ '^[A-Z]{3}$'),
  expected_delivery_date date,
  notes text,
  created_by uuid not null references auth.users(id) on delete restrict,
  submitted_by uuid references auth.users(id) on delete restrict,
  submitted_at timestamptz,
  approved_by uuid references auth.users(id) on delete restrict,
  approved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((status <> 'approved' and status <> 'partially_received' and status <> 'received') or approved_at is not null)
);
create index purchase_orders_supplier_date_idx on public.purchase_orders(supplier_id, created_at desc);
create index purchase_orders_status_date_idx on public.purchase_orders(status, created_at desc);
create trigger set_purchase_orders_updated_at before update on public.purchase_orders
for each row execute function public.set_updated_at();

create table public.purchase_order_items (
  id uuid primary key default gen_random_uuid(),
  purchase_order_id uuid not null references public.purchase_orders(id) on delete restrict,
  inventory_id uuid not null references public.inventory(id) on delete restrict,
  product_name_snapshot text not null,
  sku_snapshot text not null,
  variant_name_snapshot text,
  quantity_ordered integer not null check (quantity_ordered > 0),
  quantity_received integer not null default 0 check (quantity_received >= 0 and quantity_received <= quantity_ordered),
  unit_cost numeric(14,2) not null check (unit_cost >= 0),
  line_total numeric(14,2) generated always as (quantity_ordered::numeric * unit_cost) stored,
  created_at timestamptz not null default now(),
  unique(purchase_order_id, inventory_id)
);
create index purchase_order_items_inventory_idx on public.purchase_order_items(inventory_id);

create table public.purchase_order_receipts (
  id uuid primary key default gen_random_uuid(),
  purchase_order_id uuid not null references public.purchase_orders(id) on delete restrict,
  stock_receipt_id uuid not null unique references public.stock_receipts(id) on delete restrict,
  linked_at timestamptz not null default now(),
  linked_by uuid not null references auth.users(id) on delete restrict
);
create index purchase_order_receipts_order_idx on public.purchase_order_receipts(purchase_order_id);

alter table public.purchase_orders enable row level security;
alter table public.purchase_order_items enable row level security;
alter table public.purchase_order_receipts enable row level security;

create policy "procurement order readers can read orders"
on public.purchase_orders for select to authenticated
using (public.has_permission(auth.uid(), 'procurement.orders.read'));
create policy "procurement order readers can read lines"
on public.purchase_order_items for select to authenticated
using (public.has_permission(auth.uid(), 'procurement.orders.read'));
create policy "procurement order readers can read receipt links"
on public.purchase_order_receipts for select to authenticated
using (public.has_permission(auth.uid(), 'procurement.orders.read'));

create or replace function public.create_purchase_order(
  p_supplier_id uuid,
  p_lines jsonb,
  p_currency_code text default 'MWK',
  p_expected_delivery_date date default null,
  p_notes text default null
) returns uuid
language plpgsql security definer set search_path = ''
as $function$
declare
  v_user uuid := auth.uid();
  v_supplier public.suppliers%rowtype;
  v_order_id uuid;
  v_number text;
  v_line record;
  v_product text;
  v_sku text;
  v_variant text;
  v_count integer;
  v_distinct integer;
begin
  if v_user is null or not public.has_permission(v_user,'procurement.orders.manage') then
    raise exception 'Missing permission: procurement.orders.manage' using errcode='42501';
  end if;
  select * into v_supplier from public.suppliers where id=p_supplier_id and is_active for share;
  if not found then raise exception 'Active supplier not found' using errcode='P0002'; end if;
  if p_currency_code is null or p_currency_code !~ '^[A-Z]{3}$' then
    raise exception 'Invalid currency code' using errcode='22023';
  end if;
  if p_notes is not null and length(btrim(p_notes))>1000 then raise exception 'Notes too long' using errcode='22023'; end if;
  if p_lines is null or jsonb_typeof(p_lines)<>'array' or jsonb_array_length(p_lines)<1 or jsonb_array_length(p_lines)>100 then
    raise exception 'Provide between 1 and 100 purchase order lines' using errcode='22023';
  end if;
  select count(*),count(distinct x.inventory_id) into v_count,v_distinct
  from jsonb_to_recordset(p_lines) x(inventory_id uuid,quantity integer,unit_cost numeric);
  if v_count<>jsonb_array_length(p_lines) or v_count<>v_distinct or exists(
    select 1 from jsonb_to_recordset(p_lines) x(inventory_id uuid,quantity integer,unit_cost numeric)
    where x.inventory_id is null or x.quantity is null or x.quantity<=0 or x.unit_cost is null or x.unit_cost<0 or x.unit_cost>999999999999.99
  ) then raise exception 'Invalid or duplicate purchase order lines' using errcode='22023'; end if;
  if exists(
    select 1 from jsonb_to_recordset(p_lines) x(inventory_id uuid,quantity integer,unit_cost numeric)
    where not exists(select 1 from public.inventory i where i.id=x.inventory_id)
  ) then raise exception 'Inventory item not found' using errcode='P0002'; end if;
  v_number := 'PO-'||to_char(clock_timestamp(),'YYYYMMDD')||'-'||lpad(nextval('public.purchase_order_number_seq')::text,6,'0');
  insert into public.purchase_orders(order_number,supplier_id,supplier_name_snapshot,currency_code,expected_delivery_date,notes,created_by)
  values(v_number,p_supplier_id,v_supplier.name,p_currency_code,p_expected_delivery_date,nullif(btrim(p_notes),''),v_user)
  returning id into v_order_id;
  for v_line in select x.inventory_id,x.quantity,x.unit_cost from jsonb_to_recordset(p_lines) x(inventory_id uuid,quantity integer,unit_cost numeric) order by x.inventory_id loop
    select p.name,coalesce(v.sku,p.sku),v.name into v_product,v_sku,v_variant
    from public.inventory i join public.products p on p.id=i.product_id
    left join public.product_variants v on v.id=i.variant_id where i.id=v_line.inventory_id;
    insert into public.purchase_order_items(purchase_order_id,inventory_id,product_name_snapshot,sku_snapshot,variant_name_snapshot,quantity_ordered,unit_cost)
    values(v_order_id,v_line.inventory_id,v_product,v_sku,v_variant,v_line.quantity,round(v_line.unit_cost,2));
  end loop;
  perform public.log_audit_event('procurement.purchase_order_created','purchase_order',v_order_id,jsonb_build_object('order_number',v_number,'supplier_id',p_supplier_id,'line_count',v_count));
  return v_order_id;
end;
$function$;

create or replace function public.submit_purchase_order(p_order_id uuid)
returns void language plpgsql security definer set search_path=''
as $function$
begin
  if auth.uid() is null or not public.has_permission(auth.uid(),'procurement.orders.manage') then
    raise exception 'Missing permission: procurement.orders.manage' using errcode='42501';
  end if;
  update public.purchase_orders set status='submitted',submitted_by=auth.uid(),submitted_at=now(),updated_at=now()
  where id=p_order_id and status='draft';
  if not found then raise exception 'Only draft purchase orders can be submitted' using errcode='55000'; end if;
  perform public.log_audit_event('procurement.purchase_order_submitted','purchase_order',p_order_id,'{}'::jsonb);
end;
$function$;

create or replace function public.approve_purchase_order(p_order_id uuid)
returns void language plpgsql security definer set search_path=''
as $function$
begin
  if auth.uid() is null or not public.has_permission(auth.uid(),'procurement.orders.approve') then
    raise exception 'Missing permission: procurement.orders.approve' using errcode='42501';
  end if;
  update public.purchase_orders set status='approved',approved_by=auth.uid(),approved_at=now(),updated_at=now()
  where id=p_order_id and status='submitted';
  if not found then raise exception 'Only submitted purchase orders can be approved' using errcode='55000'; end if;
  perform public.log_audit_event('procurement.purchase_order_approved','purchase_order',p_order_id,'{}'::jsonb);
end;
$function$;

create or replace function public.receive_purchase_order(
  p_order_id uuid,
  p_lines jsonb,
  p_supplier_invoice_reference text default null,
  p_notes text default null
) returns uuid
language plpgsql security definer set search_path=''
as $function$
declare
  v_order public.purchase_orders%rowtype;
  v_line record;
  v_receipt uuid;
  v_count integer;
begin
  if auth.uid() is null or not public.has_permission(auth.uid(),'inventory.write') then
    raise exception 'Missing permission: inventory.write' using errcode='42501';
  end if;
  select * into v_order from public.purchase_orders where id=p_order_id for update;
  if not found then raise exception 'Purchase order not found' using errcode='P0002'; end if;
  if v_order.status not in ('approved','partially_received') then
    raise exception 'Purchase order must be approved before receiving' using errcode='55000';
  end if;
  if p_lines is null or jsonb_typeof(p_lines)<>'array' or jsonb_array_length(p_lines)<1 or jsonb_array_length(p_lines)>100 then
    raise exception 'Provide between 1 and 100 receipt lines' using errcode='22023';
  end if;
  select count(*) into v_count from jsonb_to_recordset(p_lines) x(inventory_id uuid,quantity integer);
  if v_count<>jsonb_array_length(p_lines) or exists(
    select 1 from jsonb_to_recordset(p_lines) x(inventory_id uuid,quantity integer)
    where x.inventory_id is null or x.quantity is null or x.quantity<=0
  ) then raise exception 'Invalid received quantities' using errcode='22023'; end if;
  if v_count<>(select count(distinct x.inventory_id) from jsonb_to_recordset(p_lines) x(inventory_id uuid)) then
    raise exception 'Duplicate inventory item in receipt' using errcode='22023';
  end if;
  for v_line in
    select x.inventory_id,x.quantity,poi.unit_cost,poi.quantity_ordered,poi.quantity_received
    from jsonb_to_recordset(p_lines) x(inventory_id uuid,quantity integer)
    join public.purchase_order_items poi on poi.purchase_order_id=p_order_id and poi.inventory_id=x.inventory_id
    order by x.inventory_id
  loop
    if v_line.quantity>v_line.quantity_ordered-v_line.quantity_received then
      raise exception 'Received quantity exceeds outstanding order quantity' using errcode='22023';
    end if;
  end loop;
  if (select count(*) from jsonb_to_recordset(p_lines) x(inventory_id uuid,quantity integer)
      join public.purchase_order_items poi on poi.purchase_order_id=p_order_id and poi.inventory_id=x.inventory_id)<>v_count then
    raise exception 'Receipt contains an item not on this purchase order' using errcode='22023';
  end if;

  select public.receive_supplier_stock(
    v_order.supplier_id,
    (select jsonb_agg(jsonb_build_object('inventory_id',x.inventory_id,'quantity',x.quantity,'unit_cost',poi.unit_cost))
     from jsonb_to_recordset(p_lines) x(inventory_id uuid,quantity integer)
     join public.purchase_order_items poi on poi.purchase_order_id=p_order_id and poi.inventory_id=x.inventory_id),
    p_supplier_invoice_reference,v_order.currency_code,
    concat('Purchase order ',v_order.order_number,case when p_notes is null or btrim(p_notes)='' then '' else '. '||btrim(p_notes) end)
  ) into v_receipt;

  for v_line in select x.inventory_id,x.quantity from jsonb_to_recordset(p_lines) x(inventory_id uuid,quantity integer) loop
    update public.purchase_order_items set quantity_received=quantity_received+v_line.quantity
    where purchase_order_id=p_order_id and inventory_id=v_line.inventory_id;
  end loop;
  insert into public.purchase_order_receipts(purchase_order_id,stock_receipt_id,linked_by)
  values(p_order_id,v_receipt,auth.uid());

  update public.purchase_orders
  set status=case when not exists(select 1 from public.purchase_order_items where purchase_order_id=p_order_id and quantity_received<quantity_ordered) then 'received' else 'partially_received' end,
      updated_at=now()
  where id=p_order_id;

  perform public.log_audit_event('procurement.purchase_order_received','purchase_order',p_order_id,jsonb_build_object('receipt_id',v_receipt));
  return v_receipt;
end;
$function$;

insert into public.permissions(key,description) values
('procurement.orders.read','View supplier purchase orders and receiving progress.'),
('procurement.orders.manage','Create and submit supplier purchase orders.'),
('procurement.orders.approve','Approve submitted supplier purchase orders.')
on conflict(key) do nothing;

insert into public.role_permissions(role_id,permission_id)
select r.id,p.id from public.roles r cross join public.permissions p
where r.name='admin' and p.key in ('procurement.orders.read','procurement.orders.manage','procurement.orders.approve')
on conflict do nothing;

grant select on public.purchase_orders,public.purchase_order_items,public.purchase_order_receipts to authenticated;
revoke all on function public.create_purchase_order(uuid,jsonb,text,date,text) from public,anon;
revoke all on function public.submit_purchase_order(uuid) from public,anon;
revoke all on function public.approve_purchase_order(uuid) from public,anon;
revoke all on function public.receive_purchase_order(uuid,jsonb,text,text) from public,anon;
grant execute on function public.create_purchase_order(uuid,jsonb,text,date,text) to authenticated;
grant execute on function public.submit_purchase_order(uuid) to authenticated;
grant execute on function public.approve_purchase_order(uuid) to authenticated;
grant execute on function public.receive_purchase_order(uuid,jsonb,text,text) to authenticated;

comment on table public.purchase_orders is 'Supplier purchase orders with controlled submission, approval and partial receipt lifecycle.';
