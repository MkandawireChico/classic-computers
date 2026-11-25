-- Record courier choice and collection method inside the immutable order delivery snapshot.
-- Courier charges are paid directly to the courier and are never included in order totals.
create or replace function public.create_order_with_courier(
  p_cart_id uuid,
  p_fulfillment_type fulfillment_type_enum,
  p_payment_method text,
  p_guest_name text,
  p_guest_phone text,
  p_guest_email text,
  p_delivery_address_id uuid,
  p_notes text,
  p_guest_delivery_line1 text,
  p_guest_delivery_line2 text,
  p_guest_delivery_city text,
  p_guest_delivery_district text,
  p_courier_provider text,
  p_courier_other_name text,
  p_courier_delivery_mode text,
  p_courier_city text,
  p_courier_district text
)
returns table(order_id uuid, order_number text)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_created record;
  v_snapshot jsonb;
  v_profile record;
  v_email text;
  v_effective_fulfillment fulfillment_type_enum;
begin
  if p_fulfillment_type = 'pickup' then
    return query
      select * from public.create_order(
        p_cart_id, 'pickup', p_payment_method, p_guest_name, p_guest_phone,
        p_guest_email, null, p_notes, null, null, null, null
      );
    return;
  end if;

  if p_courier_provider is null or p_courier_provider not in (
    'cts', 'speed', 'malawi_posts', 'ankolo', 'ampex', 'g4s', 'kwezy',
    'sososo', 'nala', 'smart_deliveries', 'other'
  ) then
    raise exception 'Choose a valid courier';
  end if;
  if p_courier_provider = 'other' and (
    nullif(btrim(p_courier_other_name), '') is null
    or length(btrim(p_courier_other_name)) > 120
  ) then
    raise exception 'Enter a valid courier name';
  end if;
  if p_courier_delivery_mode not in ('office_pickup', 'home_delivery') then
    raise exception 'Choose a courier collection method';
  end if;
  if p_courier_delivery_mode = 'office_pickup' and (
    nullif(btrim(p_courier_city), '') is null
    or length(btrim(p_courier_city)) > 100
    or length(btrim(coalesce(p_courier_district, ''))) > 100
  ) then
    raise exception 'Enter a valid courier collection town or city';
  end if;

  v_effective_fulfillment := case
    when p_courier_delivery_mode = 'office_pickup' then 'pickup'::fulfillment_type_enum
    else 'delivery'::fulfillment_type_enum
  end;

  select * into v_created
  from public.create_order(
    p_cart_id,
    v_effective_fulfillment,
    p_payment_method,
    p_guest_name,
    p_guest_phone,
    p_guest_email,
    case when p_courier_delivery_mode = 'home_delivery' then p_delivery_address_id else null end,
    p_notes,
    case when p_courier_delivery_mode = 'home_delivery' then p_guest_delivery_line1 else null end,
    case when p_courier_delivery_mode = 'home_delivery' then p_guest_delivery_line2 else null end,
    case when p_courier_delivery_mode = 'home_delivery' then p_guest_delivery_city else null end,
    case when p_courier_delivery_mode = 'home_delivery' then p_guest_delivery_district else null end
  );

  if p_courier_delivery_mode = 'office_pickup' then
    if v_created.order_id is null then
      raise exception 'Order creation failed';
    end if;
    if exists (
      select 1 from orders where id = v_created.order_id and customer_id is not null
    ) then
      select p.full_name, p.phone into v_profile
      from profiles p
      join orders o on o.customer_id = p.id
      where o.id = v_created.order_id;
      select u.email into v_email
      from auth.users u
      join orders o on o.customer_id = u.id
      where o.id = v_created.order_id;
      v_snapshot := jsonb_build_object(
        'full_name', v_profile.full_name,
        'phone', v_profile.phone,
        'email', v_email
      );
    else
      v_snapshot := jsonb_build_object(
        'full_name', p_guest_name,
        'phone', p_guest_phone,
        'email', p_guest_email
      );
    end if;
    v_snapshot := v_snapshot || jsonb_build_object(
      'line1', 'Collect from the selected courier office',
      'line2', null,
      'city', btrim(p_courier_city),
      'district', nullif(btrim(coalesce(p_courier_district, '')), ''),
      'label', 'Courier office collection'
    );
  else
    select delivery_snapshot into v_snapshot from orders where id = v_created.order_id;
    if v_snapshot is null then
      raise exception 'A home delivery address is required';
    end if;
  end if;

  v_snapshot := v_snapshot || jsonb_build_object(
    'courier', jsonb_build_object(
      'provider', p_courier_provider,
      'other_name', case when p_courier_provider = 'other' then btrim(p_courier_other_name) else null end,
      'delivery_mode', p_courier_delivery_mode,
      'destination_city', coalesce(nullif(btrim(p_courier_city), ''), v_snapshot->>'city'),
      'destination_district', coalesce(nullif(btrim(p_courier_district), ''), v_snapshot->>'district'),
      'fee_note', 'Courier charges are paid directly to the courier on collection or delivery and are not included in the order total.'
    )
  );

  update orders
  set fulfillment_type = 'delivery',
      delivery_snapshot = v_snapshot
  where id = v_created.order_id;

  return query select v_created.order_id, v_created.order_number;
end;
$$;

revoke all on function public.create_order_with_courier(
  uuid, fulfillment_type_enum, text, text, text, text, uuid, text,
  text, text, text, text, text, text, text, text, text, text
) from public;
grant execute on function public.create_order_with_courier(
  uuid, fulfillment_type_enum, text, text, text, text, uuid, text,
  text, text, text, text, text, text, text, text, text, text
) to authenticated, service_role;
